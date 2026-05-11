import type { CreditType, Entitlements, LedgerEntryType } from "./billingConfig";

export type CreditBalances = Record<CreditType, number>;
export type UsageRecord = Record<string, number>;

export function hasEntitlement(entitlements: Entitlements, key: string) {
  const value = entitlements[key];
  if (value === true) return true;
  if (value === "unlimited") return true;
  if (typeof value === "number") return value > 0;
  return false;
}

export function canUseQuota(input: { entitlements: Entitlements; usage: UsageRecord; quotaKey: string }) {
  const quota = input.entitlements[input.quotaKey];
  if (quota === "unlimited") return true;
  if (typeof quota !== "number") return false;
  const used = input.usage[input.quotaKey] ?? 0;
  return used < quota;
}

export function remainingQuota(input: { entitlements: Entitlements; usage: UsageRecord; quotaKey: string }) {
  const quota = input.entitlements[input.quotaKey];
  if (quota === "unlimited") return "unlimited" as const;
  if (typeof quota !== "number") return 0;
  return Math.max(0, quota - (input.usage[input.quotaKey] ?? 0));
}

export function canSpendCredit(input: { creditBalances: Partial<CreditBalances>; creditType: CreditType; amount?: number }) {
  const amount = input.amount ?? 1;
  return (input.creditBalances[input.creditType] ?? 0) >= amount;
}

export function createLedgerEntry(input: { studentId: string; creditType: CreditType; entryType: LedgerEntryType; amount: number; currentBalance: number; sourceType?: string; sourceId?: string; idempotencyKey: string; note?: string; metadata?: Record<string, unknown>; createdAt?: string }) {
  const balanceAfter = input.currentBalance + input.amount;
  if (balanceAfter < 0) throw new Error("Credit balance cannot go negative.");
  return { studentId: input.studentId, creditType: input.creditType, entryType: input.entryType, amount: input.amount, balanceAfter, sourceType: input.sourceType ?? null, sourceId: input.sourceId ?? null, idempotencyKey: input.idempotencyKey, note: input.note ?? null, metadata: input.metadata ?? {}, createdAt: input.createdAt ?? new Date().toISOString() };
}

export function selectAccessSource(input: { entitlements: Entitlements; usage: UsageRecord; quotaKey: string; creditBalances: Partial<CreditBalances>; creditType: CreditType; amount?: number }) {
  if (canUseQuota({ entitlements: input.entitlements, usage: input.usage, quotaKey: input.quotaKey })) return { allowed: true, source: "monthly_quota" as const, message: "Allowed through monthly plan quota." };
  if (canSpendCredit({ creditBalances: input.creditBalances, creditType: input.creditType, amount: input.amount })) return { allowed: true, source: "credit_balance" as const, message: "Allowed through purchased or granted credits." };
  return { allowed: false, source: "none" as const, message: blockedAccessMessage(input.creditType) };
}

export function blockedAccessMessage(creditType: CreditType) {
  const labels: Record<CreditType, string> = { writing_ai_correction: "Writing correction", speaking_ai_correction: "Speaking correction", writing_teacher_review: "Teacher Writing review", speaking_teacher_review: "Teacher Speaking review", mock_test: "Mock test", premium_book_access: "Premium book" };
  return "You have used all " + labels[creditType] + " access for this month. Upgrade your plan or buy extra credits to continue.";
}

export function reserveCredit(input: { studentId: string; creditType: CreditType; amount?: number; currentBalance: number; reason: string; linkedTaskId?: string; idempotencyKey: string }) {
  const amount = input.amount ?? 1;
  const ledgerEntry = createLedgerEntry({ studentId: input.studentId, creditType: input.creditType, entryType: "reserve", amount: -amount, currentBalance: input.currentBalance, sourceType: "credit_reservation", sourceId: input.linkedTaskId, idempotencyKey: input.idempotencyKey, note: input.reason });
  return { reservation: { studentId: input.studentId, creditType: input.creditType, amount, status: "reserved", reason: input.reason, linkedTaskId: input.linkedTaskId ?? null, expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString() }, ledgerEntry };
}

export function spendReservedCredit(input: { studentId: string; creditType: CreditType; amount?: number; currentReservedBalance: number; reservationId: string; idempotencyKey: string }) {
  return createLedgerEntry({ studentId: input.studentId, creditType: input.creditType, entryType: "spend", amount: 0, currentBalance: input.currentReservedBalance, sourceType: "credit_reservation", sourceId: input.reservationId, idempotencyKey: input.idempotencyKey, note: "Reserved credit converted to successful spend." });
}

export function releaseReservedCredit(input: { studentId: string; creditType: CreditType; amount?: number; currentBalance: number; reservationId: string; idempotencyKey: string; reason?: string }) {
  const amount = input.amount ?? 1;
  return createLedgerEntry({ studentId: input.studentId, creditType: input.creditType, entryType: "release_reservation", amount, currentBalance: input.currentBalance, sourceType: "credit_reservation", sourceId: input.reservationId, idempotencyKey: input.idempotencyKey, note: input.reason ?? "Action failed or was cancelled; reserved credit released." });
}

export function applyLedgerEntries(startingBalance: number, entries: Array<{ amount: number }>) {
  return entries.reduce((balance, entry) => {
    const next = balance + entry.amount;
    if (next < 0) throw new Error("Credit balance cannot go negative.");
    return next;
  }, startingBalance);
}

export function validateCoupon(input: { code?: string; coupons: Array<{ code: string; active: boolean; redeemedCount: number; maxRedemptions: number | null; startsAt?: string | null; endsAt?: string | null; discountType: string; discountValue: number }> }) {
  const code = (input.code ?? "").trim().toUpperCase();
  const coupon = input.coupons.find((item) => item.code.toUpperCase() === code);
  if (!coupon) return { valid: false, reason: "Coupon was not found." };
  if (!coupon.active) return { valid: false, reason: "Coupon is not active." };
  if (coupon.maxRedemptions !== null && coupon.redeemedCount >= coupon.maxRedemptions) return { valid: false, reason: "Coupon has reached its redemption limit." };
  const now = Date.now();
  if (coupon.startsAt && new Date(coupon.startsAt).getTime() > now) return { valid: false, reason: "Coupon has not started yet." };
  if (coupon.endsAt && new Date(coupon.endsAt).getTime() < now) return { valid: false, reason: "Coupon has expired." };
  return { valid: true, coupon };
}

export function entitlementSnapshot(entitlements: Entitlements) {
  return Object.entries(entitlements).map(([key, value]) => ({ key, value, active: value === "unlimited" || value === true || (typeof value === "number" && value > 0) }));
}
