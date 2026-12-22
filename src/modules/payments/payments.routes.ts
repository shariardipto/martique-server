import express, { Router, type Request, type Response } from "express";
import type { Filter } from "mongodb";
import { z } from "zod";
import { payments } from "../../config/database.js";
import { env } from "../../config/env.js";
import { readStripeWebhook } from "../../integrations/stripe.js";
import { badRequest } from "../../lib/api-error.js";
import { contains, listQuery, paginate } from "../../lib/list.js";
import { verifyAdmin } from "../../middleware/auth.js";
import type { PaymentDoc } from "../../types.js";
import { settle } from "./payments.service.js";

/** Sends the buyer to the right result page. 303 turns the gateway's POST into a normal page visit. */
async function finish(res: Response, transactionId: unknown, hint?: "failed" | "cancelled") {
  const status = await settle(transactionId, hint).catch((error) => {
    console.error("Payment check failed:", error);
    return "initiated" as const;
  });
  const page = { paid: "success", failed: "failed", cancelled: "cancelled", initiated: "success", unknown: "failed" }[status];
  const query = typeof transactionId === "string" ? `?tran=${encodeURIComponent(transactionId)}` : "";
  res.redirect(303, `${env.CLIENT_ORIGIN}/payment/${page}${query}`);
}

const form = express.urlencoded({ extended: false, limit: "100kb" });
const idIn = (req: Request) => req.body?.tran_id ?? req.query.tran_id;

export const paymentCallbacks = Router();
paymentCallbacks.get("/stripe/return", (req, res) => finish(res, req.query.tran_id));
paymentCallbacks.get("/stripe/cancel", (req, res) => finish(res, req.query.tran_id, "cancelled"));
paymentCallbacks.all("/sslcommerz/success", form, (req, res) => finish(res, idIn(req)));
paymentCallbacks.all("/sslcommerz/fail", form, (req, res) => finish(res, idIn(req), "failed"));
paymentCallbacks.all("/sslcommerz/cancel", form, (req, res) => finish(res, idIn(req), "cancelled"));
paymentCallbacks.post("/sslcommerz/ipn", form, async (req, res) => {
  res.json({ data: { status: await settle(idIn(req)) } });
});

/** Needs the untouched body to check the signature, so it's mounted before the JSON parser. */
export const stripeWebhook = [
  express.raw({ type: "application/json", limit: "1mb" }),
  async (req: Request, res: Response) => {
    let transactionId: string | null;
    try {
      transactionId = readStripeWebhook(req.body, req.get("stripe-signature") ?? "");
    } catch (error) {
      if (error instanceof Error && error.name.startsWith("Stripe")) throw badRequest("Invalid signature.");
      throw error;
    }
    if (transactionId) await settle(transactionId);
    res.json({ received: true });
  },
];

export const paymentView = (payment: PaymentDoc) => ({
  transactionId: payment.transactionId,
  orderNo: payment.orderNo,
  buyer: { name: payment.buyer.name, email: payment.buyer.email },
  gateway: payment.gateway,
  amount: payment.amount,
  currency: payment.currency,
  status: payment.status,
  validation: payment.validation ?? null,
  validatedAt: payment.validatedAt ?? null,
  createdAt: payment.createdAt,
});

const paymentQuery = listQuery.extend({
  status: z.enum(["initiated", "paid", "failed", "cancelled"]).optional().catch(undefined),
});

export const adminPayments = Router();
adminPayments.use(verifyAdmin);
adminPayments.get("/", async (req, res) => {
  const query = paymentQuery.parse(req.query);
  const filter: Filter<PaymentDoc> = {
    ...(query.status && { status: query.status }),
    ...(query.q && { transactionId: contains(query.q) }),
  };
  res.json(await paginate(payments, filter, { createdAt: -1, _id: -1 }, query, paymentView));
});
/** Asks the gateway again. An admin can never decide the outcome. */
adminPayments.post("/:transactionId/check", async (req, res) => {
  res.json({ data: { status: await settle(req.params.transactionId) } });
});
