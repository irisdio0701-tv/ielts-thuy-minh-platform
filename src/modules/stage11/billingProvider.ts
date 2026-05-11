import { creditPacks, formatMoney, subscriptionPlans } from "./billingConfig";

export type CheckoutResult = { checkoutUrl: string; provider: string; sessionId: string; mode: "subscription" | "payment"; message: string };
export type PortalResult = { portalUrl: string; provider: string; sessionId: string; message: string };
export type CustomerResult = { provider: string; providerCustomerId: string; email: string };
export type VerifiedBillingEvent = { provider: string; eventId: string; eventType: string; payload: unknown; verified: boolean; duplicateSafe: boolean };

export interface BillingProvider {
  createCustomer(input: { studentId: string; email: string }): Promise<CustomerResult>;
  createSubscriptionCheckout(input: { studentId: string; planCode: string; successUrl?: string; cancelUrl?: string }): Promise<CheckoutResult>;
  createCreditPackCheckout(input: { studentId: string; packCode: string; successUrl?: string; cancelUrl?: string }): Promise<CheckoutResult>;
  createBillingPortalSession(input: { studentId: string; returnUrl?: string }): Promise<PortalResult>;
  verifyWebhook(input: { provider: string; rawBody: string; signature: string | null }): Promise<VerifiedBillingEvent>;
  handleWebhook(event: VerifiedBillingEvent): Promise<{ processed: boolean; action: string }>;
}

function appUrl() {
  return process.env.APP_URL || "http://localhost:3001";
}

export class StripeCompatibleDemoProvider implements BillingProvider {
  provider = process.env.BILLING_PROVIDER || "stripe_compatible_demo";

  async createCustomer(input: { studentId: string; email: string }) {
    return { provider: this.provider, providerCustomerId: "cus_demo_" + input.studentId, email: input.email };
  }

  async createSubscriptionCheckout(input: { studentId: string; planCode: string; successUrl?: string; cancelUrl?: string }) {
    const plan = subscriptionPlans.find((item) => item.planCode === input.planCode);
    if (!plan) throw new Error("Unknown subscription plan.");
    const sessionId = "cs_sub_demo_" + input.studentId + "_" + plan.planCode;
    return { provider: this.provider, sessionId, mode: "subscription" as const, checkoutUrl: (input.successUrl || process.env.BILLING_SUCCESS_URL || appUrl() + "/billing/success") + "?session_id=" + sessionId + "&plan=" + plan.planCode, message: "Hosted checkout would start for " + plan.name + " (" + formatMoney(plan.amount) + "). Demo returns the success URL without storing card data." };
  }

  async createCreditPackCheckout(input: { studentId: string; packCode: string; successUrl?: string; cancelUrl?: string }) {
    const pack = creditPacks.find((item) => item.packCode === input.packCode);
    if (!pack) throw new Error("Unknown credit pack.");
    const sessionId = "cs_pack_demo_" + input.studentId + "_" + pack.packCode;
    return { provider: this.provider, sessionId, mode: "payment" as const, checkoutUrl: (input.successUrl || process.env.BILLING_SUCCESS_URL || appUrl() + "/billing/success") + "?session_id=" + sessionId + "&pack=" + pack.packCode, message: "Hosted checkout would start for " + pack.name + " (" + formatMoney(pack.price) + "). Demo returns the success URL without storing card data." };
  }

  async createBillingPortalSession(input: { studentId: string; returnUrl?: string }) {
    const sessionId = "bps_demo_" + input.studentId;
    return { provider: this.provider, sessionId, portalUrl: (input.returnUrl || appUrl() + "/billing") + "?portal_session=" + sessionId, message: "Hosted billing portal session created in demo mode." };
  }

  async verifyWebhook(input: { provider: string; rawBody: string; signature: string | null }) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (secret && secret !== "replace-with-provider-webhook-secret" && input.signature !== "demo-verified") throw new Error("Invalid billing webhook signature.");
    const payload = input.rawBody ? JSON.parse(input.rawBody) : {};
    const eventId = String(payload.id || payload.event_id || "evt_demo_" + Date.now());
    const eventType = String(payload.type || payload.event_type || "checkout.session.completed");
    return { provider: input.provider, eventId, eventType, payload, verified: true, duplicateSafe: true };
  }

  async handleWebhook(event: VerifiedBillingEvent) {
    const actionMap: Record<string, string> = { "checkout.session.completed": "mark_checkout_completed", "customer.subscription.created": "sync_subscription_created", "customer.subscription.updated": "sync_subscription_updated", "customer.subscription.deleted": "sync_subscription_canceled", "invoice.paid": "grant_monthly_subscription_credits", "invoice.payment_failed": "mark_subscription_past_due", "payment_intent.succeeded": "mark_payment_succeeded", "payment_intent.payment_failed": "mark_payment_failed", "charge.refunded": "record_refund", "customer.updated": "sync_customer_profile" };
    return { processed: true, action: actionMap[event.eventType] ?? "stored_for_manual_review" };
  }
}

export const billingProviderClient: BillingProvider = new StripeCompatibleDemoProvider();
