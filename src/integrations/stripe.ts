import Stripe from "stripe";
import { env } from "../config/env.js";
import { badRequest, unavailable } from "../lib/api-error.js";
import type { PaymentGateway } from "./gateway.js";

let client: Stripe | undefined;
function stripe() {
  if (!env.STRIPE_SECRET_KEY) throw unavailable("Card payment isn't set up yet.");
  return (client ??= new Stripe(env.STRIPE_SECRET_KEY, { timeout: 20_000, maxNetworkRetries: 2 }));
}

export const stripeGateway: PaymentGateway = {
  ready: () => Boolean(env.STRIPE_SECRET_KEY),

  async open(payment, order) {
    const back = `${env.SERVER_URL}/api/v1/payments/stripe`;
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      // People pay exactly the price they saw. Otherwise Stripe offers its own conversion on some visits.
      adaptive_pricing: { enabled: false },
      customer_email: payment.buyer.email,
      client_reference_id: payment.transactionId,
      metadata: { transactionId: payment.transactionId, orderNo: order.orderNo },
      line_items: order.items.map((item) => ({
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: item.finalUsd,
          product_data: { name: item.name, images: [item.thumbnail] },
        },
      })),
      success_url: `${back}/return?tran_id=${payment.transactionId}`,
      cancel_url: `${back}/cancel?tran_id=${payment.transactionId}`,
    });
    if (!session.url) throw unavailable("The payment page couldn't be opened. Please try again.");
    return { url: session.url, ref: session.id };
  },

  async check(payment) {
    if (!payment.gatewayRef) return { state: "open", amount: 0, currency: "USD", result: "no session" };
    const session = await stripe().checkout.sessions.retrieve(payment.gatewayRef, {
      expand: ["payment_intent.payment_method"],
    });
    const intent = typeof session.payment_intent === "object" ? session.payment_intent : null;
    const method = intent && typeof intent.payment_method === "object" ? intent.payment_method : null;
    return {
      state: session.payment_status === "paid" ? "paid" : session.status === "expired" ? "failed" : "open",
      amount: session.amount_total ?? 0,
      currency: (session.currency ?? "").toUpperCase(),
      result: session.payment_status,
      ...(intent && { reference: intent.id }),
      // Brand only. No card numbers, not even the last four digits.
      ...(method && { method: method.card ? `Card (${method.card.brand})` : method.type }),
    };
  },
};

/** Returns our transaction ID from a webhook, once Stripe's signature is confirmed. */
export function readStripeWebhook(body: Buffer, signature: string): string | null {
  if (!env.STRIPE_WEBHOOK_SECRET) throw unavailable("Stripe notifications aren't set up yet.");
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    throw badRequest("Invalid signature.");
  }
  return event.type.startsWith("checkout.session.")
    ? (event.data.object as Stripe.Checkout.Session).client_reference_id
    : null;
}
