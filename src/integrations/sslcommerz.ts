import { env } from "../config/env.js";
import { unavailable } from "../lib/api-error.js";
import type { PaymentGateway } from "./gateway.js";

const HOST =
  env.SSLCOMMERZ_SANDBOX === "true" ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com";

function store() {
  const { SSLCOMMERZ_STORE_ID, SSLCOMMERZ_STORE_PASSWORD } = env;
  if (!SSLCOMMERZ_STORE_ID || !SSLCOMMERZ_STORE_PASSWORD) throw unavailable("SSLCommerz isn't set up yet.");
  return { store_id: SSLCOMMERZ_STORE_ID, store_passwd: SSLCOMMERZ_STORE_PASSWORD };
}

interface Transaction {
  status?: string;
  tran_id?: string;
  bank_tran_id?: string;
  card_type?: string;
  risk_title?: string;
  currency?: string;
  amount?: string;
  /** Only filled in when the buyer was charged in another currency than taka. */
  currency_type?: string;
  currency_amount?: string;
}

export const sslcommerzGateway: PaymentGateway = {
  ready: () => Boolean(env.SSLCOMMERZ_STORE_ID && env.SSLCOMMERZ_STORE_PASSWORD),

  async open(payment, order) {
    const back = `${env.SERVER_URL}/api/v1/payments/sslcommerz`;
    const response = await fetch(`${HOST}/gwprocess/v4/api.php`, {
      method: "POST",
      signal: AbortSignal.timeout(25_000),
      body: new URLSearchParams({
        ...store(),
        total_amount: (payment.amount / 100).toFixed(2),
        currency: payment.currency,
        tran_id: payment.transactionId,
        success_url: `${back}/success`,
        fail_url: `${back}/fail`,
        cancel_url: `${back}/cancel`,
        ipn_url: `${back}/ipn`,
        product_name: order.items.map((item) => item.name).join(", ").slice(0, 250),
        product_category: "Digital products",
        product_profile: "non-physical-goods",
        shipping_method: "NO",
        num_of_item: String(order.items.length),
        cus_name: payment.buyer.name.slice(0, 50),
        cus_email: payment.buyer.email.slice(0, 50),
        // The gateway insists on these. Digital orders have no address, so we say so.
        cus_add1: "Digital delivery",
        cus_city: "Dhaka",
        cus_country: "Bangladesh",
        cus_phone: "N/A",
      }),
    }).catch(() => null);
    const body = (await response?.json().catch(() => null)) as
      | { status?: string; GatewayPageURL?: string; failedreason?: string }
      | null;
    if (body?.status !== "SUCCESS" || !body.GatewayPageURL) {
      console.error("SSLCommerz could not open a payment:", body?.failedreason ?? response?.status ?? "no answer");
      throw unavailable("SSLCommerz isn't answering right now. Please try again in a moment.");
    }
    return { url: body.GatewayPageURL };
  },

  async check(payment) {
    // Looked up by our own transaction ID, so nothing sent to our address has to be believed.
    const query = new URLSearchParams({ ...store(), tran_id: payment.transactionId, v: "1", format: "json" });
    const response = await fetch(`${HOST}/validator/api/merchantTransIDvalidationAPI.php?${query}`, {
      signal: AbortSignal.timeout(20_000),
    }).catch(() => null);
    const body = (await response?.json().catch(() => null)) as (Transaction & { element?: Transaction[] }) | null;
    if (!body) throw unavailable("SSLCommerz isn't answering right now. Your payment will be checked again.");

    // A single attempt arrives as the answer itself, several arrive as a list. A successful one always wins.
    const attempts = (body.element ?? [body]).filter((attempt) => attempt.tran_id === payment.transactionId);
    const paid = attempts.find((attempt) => attempt.status === "VALID" || attempt.status === "VALIDATED");
    const last = paid ?? attempts[0];
    return {
      state: paid
        ? "paid"
        : last?.status === "FAILED"
          ? "failed"
          : last?.status === "CANCELLED"
            ? "cancelled"
            : "open",
      amount: Math.round(Number(last?.currency_amount || last?.amount || 0) * 100),
      currency: last?.currency_type || last?.currency || "",
      result: last?.status ?? "NOT_FOUND",
      ...(last?.bank_tran_id && { reference: last.bank_tran_id }),
      ...(last?.card_type && { method: last.card_type }),
      ...(last?.risk_title && { risk: last.risk_title }),
    };
  },
};
