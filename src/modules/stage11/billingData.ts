import { creditPacks, entitlementDefinitions, subscriptionPlans, type Entitlements } from "./billingConfig";
import { createLedgerEntry, entitlementSnapshot, remainingQuota, selectAccessSource } from "./billingEngine";

export const demoStudentId = "student_demo_001";
export const demoAdminId = "admin_demo_001";
export const demoCustomer = { id: "bcus_demo_001", studentId: demoStudentId, provider: "stripe_compatible_demo", providerCustomerId: "cus_demo_student_demo_001", email: "student@example.com" };
export const currentPlan = subscriptionPlans.find((plan) => plan.planCode === "pro") ?? subscriptionPlans[0];
export const currentEntitlements = currentPlan.entitlements as Entitlements;
export const currentSubscription = { id: "sub_demo_001", studentId: demoStudentId, planCode: currentPlan.planCode, planName: currentPlan.name, status: "active", currentPeriodStart: "2026-05-01", currentPeriodEnd: "2026-06-01", cancelAtPeriodEnd: false, provider: "stripe_compatible_demo", providerSubscriptionId: "sub_demo_pro_001" };
export const monthlyUsage = { question_bank_monthly_limit: 142, mock_tests_monthly: 1, writing_ai_corrections_monthly: 7, speaking_ai_corrections_monthly: 5, teacher_writing_reviews_monthly: 0, teacher_speaking_reviews_monthly: 0 };
export const monthlyUsageRecord = monthlyUsage as Record<string, number>;
export const creditBalances = { writing_ai_correction: 14, speaking_ai_correction: 8, writing_teacher_review: 1, speaking_teacher_review: 1, mock_test: 3, premium_book_access: 0 };

export const studentEntitlements = entitlementSnapshot(currentEntitlements).map((item) => ({ ...item, studentId: demoStudentId, sourceType: "subscription_plan", sourceId: currentSubscription.id, startsAt: currentSubscription.currentPeriodStart, endsAt: currentSubscription.currentPeriodEnd }));
export const usageMeters = Object.keys(currentEntitlements).map((key) => ({ key, allowance: currentEntitlements[key], used: monthlyUsageRecord[key] ?? 0, remaining: remainingQuota({ entitlements: currentEntitlements, usage: monthlyUsageRecord, quotaKey: key }) }));
export const accessChecks = [
  { action: "Writing AI correction", ...selectAccessSource({ entitlements: currentEntitlements, usage: monthlyUsageRecord, quotaKey: "writing_ai_corrections_monthly", creditBalances, creditType: "writing_ai_correction" }) },
  { action: "Speaking AI correction", ...selectAccessSource({ entitlements: currentEntitlements, usage: monthlyUsageRecord, quotaKey: "speaking_ai_corrections_monthly", creditBalances, creditType: "speaking_ai_correction" }) },
  { action: "Teacher Writing review", ...selectAccessSource({ entitlements: currentEntitlements, usage: monthlyUsageRecord, quotaKey: "teacher_writing_reviews_monthly", creditBalances, creditType: "writing_teacher_review" }) },
  { action: "Mock test start", ...selectAccessSource({ entitlements: currentEntitlements, usage: monthlyUsageRecord, quotaKey: "mock_tests_monthly", creditBalances, creditType: "mock_test" }) }
];

export const creditLedgerEntries = [
  createLedgerEntry({ studentId: demoStudentId, creditType: "writing_ai_correction", entryType: "subscription_renewal", amount: 50, currentBalance: 0, sourceType: "subscription", sourceId: currentSubscription.id, idempotencyKey: "renewal_2026_05_writing_ai", createdAt: "2026-05-01T00:00:00.000Z", note: "Monthly Pro writing correction quota granted." }),
  createLedgerEntry({ studentId: demoStudentId, creditType: "writing_ai_correction", entryType: "spend", amount: -7, currentBalance: 50, sourceType: "student_usage", sourceId: "writing_may_usage", idempotencyKey: "usage_2026_05_writing_ai_7", createdAt: "2026-05-05T08:00:00.000Z", note: "Writing corrections used this month." }),
  createLedgerEntry({ studentId: demoStudentId, creditType: "writing_ai_correction", entryType: "admin_grant", amount: 14, currentBalance: 43, sourceType: "admin_action", sourceId: "admin_action_001", idempotencyKey: "admin_grant_001", createdAt: "2026-05-06T09:00:00.000Z", note: "Support grant for launch cohort." }),
  createLedgerEntry({ studentId: demoStudentId, creditType: "mock_test", entryType: "grant", amount: 5, currentBalance: 0, sourceType: "credit_pack", sourceId: "mock_test_5", idempotencyKey: "pack_mock_5_demo", createdAt: "2026-05-03T11:00:00.000Z", note: "One-time mock test pack purchase." }),
  createLedgerEntry({ studentId: demoStudentId, creditType: "mock_test", entryType: "spend", amount: -2, currentBalance: 5, sourceType: "mock_session", sourceId: "mock_demo_001", idempotencyKey: "spend_mock_demo_001", createdAt: "2026-05-04T11:00:00.000Z", note: "Two mock sessions started." })
];
export const creditReservations = [{ id: "res_demo_001", studentId: demoStudentId, creditType: "writing_teacher_review", amount: 1, status: "reserved", reason: "Teacher review task processing", linkedTaskId: "review_task_demo_001", expiresAt: "2026-05-06T22:00:00.000Z" }];
export const billingTransactions = [
  { id: "txn_demo_001", studentId: demoStudentId, provider: "stripe_compatible_demo", amount: currentPlan.amount, currency: "AUD", status: "paid", transactionType: "subscription", providerInvoiceId: "in_demo_001", createdAt: "2026-05-01" },
  { id: "txn_demo_002", studentId: demoStudentId, provider: "stripe_compatible_demo", amount: 1500, currency: "AUD", status: "paid", transactionType: "credit_pack", providerCheckoutSessionId: "cs_pack_demo_001", createdAt: "2026-05-03" }
];
export const invoices = billingTransactions.map((txn) => ({ id: txn.providerInvoiceId ?? txn.id, transactionId: txn.id, amount: txn.amount, currency: txn.currency, status: txn.status, downloadUrl: "/billing/invoice-demo.pdf", createdAt: txn.createdAt }));
export const coupons = [{ id: "coupon_launch20", code: "LAUNCH20", description: "20% launch discount for first IELTS cohort.", discountType: "percent", discountValue: 20, maxRedemptions: 100, redeemedCount: 12, startsAt: "2026-05-01", endsAt: "2026-06-01", active: true }, { id: "coupon_teachertrial", code: "TEACHERTRIAL", description: "Teacher review trial credit.", discountType: "fixed_credit", discountValue: 1, maxRedemptions: 50, redeemedCount: 4, startsAt: "2026-05-01", endsAt: null, active: true }];
export const billingWebhookEvents = [{ id: "bwe_demo_001", provider: "stripe_compatible_demo", eventId: "evt_demo_invoice_paid", eventType: "invoice.paid", processed: true, processedAt: "2026-05-01T00:01:00.000Z", errorMessage: null }, { id: "bwe_demo_002", provider: "stripe_compatible_demo", eventId: "evt_demo_payment_failed", eventType: "invoice.payment_failed", processed: false, processedAt: null, errorMessage: "Demo failure waiting for retry." }];
export const adminBillingActions = [{ id: "admin_action_001", adminId: demoAdminId, studentId: demoStudentId, actionType: "admin_grant", oldValue: { writing_ai_correction: 0 }, newValue: { writing_ai_correction: 14 }, reason: "Launch cohort support grant", createdAt: "2026-05-06" }];
export const billingSummary = { studentId: demoStudentId, customer: demoCustomer, subscription: currentSubscription, plan: currentPlan, entitlements: studentEntitlements, creditBalances, usageMeters, accessChecks, transactions: billingTransactions, invoices, reservations: creditReservations, billingIssue: null };
export { creditPacks, entitlementDefinitions, subscriptionPlans };
