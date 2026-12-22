import { categories, inTransaction, orders, payments, products, users } from "../../config/database.js";
import type { GatewayAnswer } from "../../integrations/gateway.js";
import type { PaymentDoc, PaymentStatus } from "../../types.js";
import { gateways } from "../checkout/checkout.service.js";

/**
 * The only code that can mark an order as paid. Everything happens in one
 * transaction, and only the first call does anything, so a webhook and a
 * returning buyer can never count the same sale twice.
 */
export async function finalizePayment(payment: PaymentDoc, answer: GatewayAnswer): Promise<void> {
  const now = new Date();
  await inTransaction(async (session) => {
    const { modifiedCount } = await payments.updateOne(
      { _id: payment._id, status: { $ne: "paid" } },
      { $set: { status: "paid", validatedAt: now, validation: validationOf(answer) } },
      { session },
    );
    if (!modifiedCount) return;

    const order = await orders.findOneAndUpdate(
      { _id: payment.orderId },
      { $set: { paymentStatus: "paid", orderStatus: "completed", paidAt: now } },
      { session, returnDocument: "after" },
    );
    if (!order) throw new Error(`Payment ${payment.transactionId} has no order`);

    const productIds = order.items.map((item) => item.productId);
    await products.updateMany({ _id: { $in: productIds } }, { $inc: { totalSales: 1 } }, { session });
    await users.updateOne(
      { _id: order.buyer.id },
      { $pull: { cart: { productId: { $in: productIds } } } },
      { session },
    );
    if (order.couponCode) {
      await categories.updateOne(
        { "coupons.code": order.couponCode },
        { $inc: { "coupons.$.usedCount": 1 } },
        { session },
      );
    }
  });
}

const validationOf = ({ reference, method, result, risk }: GatewayAnswer) => ({
  result,
  ...(reference && { reference }),
  ...(method && { method }),
  ...(risk && { risk }),
});

async function close(payment: PaymentDoc, status: "failed" | "cancelled", answer: GatewayAnswer) {
  const { modifiedCount } = await payments.updateOne(
    { _id: payment._id, status: "initiated" },
    { $set: { status, validatedAt: new Date(), validation: validationOf(answer) } },
  );
  if (modifiedCount) {
    await orders.updateOne(
      { _id: payment.orderId, paymentStatus: "unpaid" },
      { $set: { paymentStatus: status, orderStatus: status } },
    );
  }
}

/**
 * Asks the gateway what happened to a payment and records the answer. Safe to
 * call any number of times, by anyone: only the gateway's own answer counts.
 * `hint` is what the visitor's browser claims, used only when nothing was paid.
 */
export async function settle(transactionId: unknown, hint?: "failed" | "cancelled"): Promise<PaymentStatus | "unknown"> {
  if (typeof transactionId !== "string") return "unknown";
  const payment = await payments.findOne({ transactionId });
  if (!payment) return "unknown";
  if (payment.status === "paid") return "paid";

  const answer = await gateways[payment.gateway].check(payment);
  if (answer.state === "paid") {
    if (answer.amount !== payment.amount || answer.currency !== payment.currency) {
      console.error(
        `Payment ${transactionId}: expected ${payment.amount} ${payment.currency}, gateway says ${answer.amount} ${answer.currency}`,
      );
      await close(payment, "failed", { ...answer, result: "AMOUNT_MISMATCH" });
      return "failed";
    }
    await finalizePayment(payment, answer);
    return "paid";
  }
  const status = answer.state === "open" ? hint : answer.state;
  if (!status) return payment.status;
  await close(payment, status, answer);
  return status;
}
