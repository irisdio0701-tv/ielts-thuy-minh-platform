export type BillingInterval = "none" | "monthly";
export type EntitlementValue = boolean | number | "unlimited";
export type Entitlements = Record<string, EntitlementValue>;
export type CreditType = "writing_ai_correction" | "speaking_ai_correction" | "writing_teacher_review" | "speaking_teacher_review" | "mock_test" | "premium_book_access";
export type LedgerEntryType = "grant" | "spend" | "reserve" | "release_reservation" | "refund" | "expire" | "adjustment" | "subscription_renewal" | "admin_grant" | "admin_revoke" | "failed_payment_reversal";
export type SubscriptionStatus = "trialing" | "active" | "past_due" | "unpaid" | "canceled" | "incomplete" | "incomplete_expired" | "paused" | "manual";

export const billingCurrency = "AUD";
export const billingProvider = "stripe_compatible";
export const reservationExpiryMinutes = 60;

export const entitlementDefinitions = [
  { key: "question_bank_monthly_limit", name: "Question bank monthly limit", valueType: "number_or_unlimited" },
  { key: "mock_tests_monthly", name: "Mock tests monthly", valueType: "number" },
  { key: "writing_ai_corrections_monthly", name: "Writing AI corrections monthly", valueType: "number" },
  { key: "speaking_ai_corrections_monthly", name: "Speaking AI corrections monthly", valueType: "number" },
  { key: "teacher_writing_reviews_monthly", name: "Teacher writing reviews monthly", valueType: "number" },
  { key: "teacher_speaking_reviews_monthly", name: "Teacher speaking reviews monthly", valueType: "number" },
  { key: "premium_books", name: "Premium book access", valueType: "boolean" },
  { key: "vocab_games", name: "Vocabulary games", valueType: "boolean" },
  { key: "advanced_analytics", name: "Advanced analytics", valueType: "boolean" },
  { key: "priority_review_queue", name: "Priority review queue", valueType: "boolean" }
] as const;

export const subscriptionPlans = [
  { planCode: "free", name: "Free", description: "Start IELTS practice with limited monthly usage.", billingInterval: "none" as const, amount: 0, currency: billingCurrency, displayOrder: 1, featured: false, entitlements: { question_bank_monthly_limit: 50, mock_tests_monthly: 0, writing_ai_corrections_monthly: 1, speaking_ai_corrections_monthly: 1, teacher_writing_reviews_monthly: 0, teacher_speaking_reviews_monthly: 0, premium_books: false, vocab_games: true, advanced_analytics: false } },
  { planCode: "starter", name: "Starter", description: "Self-study plan for steady weekly IELTS preparation.", billingInterval: "monthly" as const, amount: 2900, currency: billingCurrency, displayOrder: 2, featured: false, entitlements: { question_bank_monthly_limit: 500, mock_tests_monthly: 1, writing_ai_corrections_monthly: 10, speaking_ai_corrections_monthly: 10, teacher_writing_reviews_monthly: 0, teacher_speaking_reviews_monthly: 0, premium_books: true, vocab_games: true, advanced_analytics: true } },
  { planCode: "pro", name: "Pro", description: "Full practice access with advanced analytics and more correction quota.", billingInterval: "monthly" as const, amount: 5900, currency: billingCurrency, displayOrder: 3, featured: true, entitlements: { question_bank_monthly_limit: "unlimited", mock_tests_monthly: 4, writing_ai_corrections_monthly: 50, speaking_ai_corrections_monthly: 50, teacher_writing_reviews_monthly: 0, teacher_speaking_reviews_monthly: 0, premium_books: true, vocab_games: true, advanced_analytics: true } },
  { planCode: "premium_teacher", name: "Premium Teacher Review", description: "Pro access plus monthly teacher Writing and Speaking review credits.", billingInterval: "monthly" as const, amount: 11900, currency: billingCurrency, displayOrder: 4, featured: false, entitlements: { question_bank_monthly_limit: "unlimited", mock_tests_monthly: 8, writing_ai_corrections_monthly: 100, speaking_ai_corrections_monthly: 100, teacher_writing_reviews_monthly: 4, teacher_speaking_reviews_monthly: 4, premium_books: true, vocab_games: true, advanced_analytics: true, priority_review_queue: true } },
  { planCode: "manual_admin_grant", name: "Manual/Admin Grant", description: "Scholarship, support, or internal access granted by an admin.", billingInterval: "none" as const, amount: 0, currency: billingCurrency, displayOrder: 5, featured: false, entitlements: { question_bank_monthly_limit: "unlimited", mock_tests_monthly: 8, writing_ai_corrections_monthly: 100, speaking_ai_corrections_monthly: 100, teacher_writing_reviews_monthly: 4, teacher_speaking_reviews_monthly: 4, premium_books: true, vocab_games: true, advanced_analytics: true, priority_review_queue: true } }
] as const;

export const creditPacks = [
  { packCode: "writing_ai_10", name: "10 Writing AI Corrections", creditType: "writing_ai_correction" as CreditType, amount: 10, price: 1200, description: "Extra Writing correction credits for essays and Task 1 responses." },
  { packCode: "speaking_ai_10", name: "10 Speaking AI Corrections", creditType: "speaking_ai_correction" as CreditType, amount: 10, price: 1200, description: "Extra Speaking correction credits for Part 1, 2, and 3 practice." },
  { packCode: "teacher_writing_1", name: "1 Teacher Writing Review", creditType: "writing_teacher_review" as CreditType, amount: 1, price: 1800, description: "Human teacher review for one Writing response." },
  { packCode: "teacher_speaking_1", name: "1 Teacher Speaking Review", creditType: "speaking_teacher_review" as CreditType, amount: 1, price: 1800, description: "Human teacher review for one Speaking recording." },
  { packCode: "mock_test_5", name: "5 Mock Test Credits", creditType: "mock_test" as CreditType, amount: 5, price: 1500, description: "Extra full IELTS-style mock practice starts." }
] as const;

export const quotaToCreditMap: Record<string, CreditType> = {
  writing_ai_corrections_monthly: "writing_ai_correction",
  speaking_ai_corrections_monthly: "speaking_ai_correction",
  teacher_writing_reviews_monthly: "writing_teacher_review",
  teacher_speaking_reviews_monthly: "speaking_teacher_review",
  mock_tests_monthly: "mock_test"
};

export function formatMoney(cents: number, currency = billingCurrency) {
  return new Intl.NumberFormat("en-AU", { style: "currency", currency }).format(cents / 100);
}
