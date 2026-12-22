import Stripe from "stripe";
import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { categories, orders, payments, products, users } from "../src/config/database.js";
import { createApp } from "../src/create-app.js";
import type { ProductDoc, UserDoc } from "../src/types.js";
import { buy, call, fake, makeCategory, makeProduct, makeUser, openPayment, start } from "./helpers.js";

let buyer: UserDoc, seller: UserDoc, admin: UserDoc, product: ProductDoc;
let category: Awaited<ReturnType<typeof makeCategory>>;
beforeAll(async () => {
  await start();
  [seller, admin] = await Promise.all([makeUser("seller"), makeUser("admin")]);
  category = await makeCategory("Templates", [{ code: "SAVE10", percent: 10, usageLimit: 1 }, { code: "OLD10", percent: 10, expiresAt: new Date(0) }]);
});
beforeEach(async () => {
  fake.says = {};
  [buyer, product] = await Promise.all([makeUser("buyer"), makeProduct(seller, category, { priceUsd: 2500, discountUsd: 2000 })]);
});
const orderOf = (tran: string) => payments.findOne({ transactionId: tran }).then((payment) => orders.findOne({ _id: payment!.orderId }));

describe("prices", () => {
  it("come from the database, whatever the browser sends", async () => {
    const { amount, currency } = await openPayment(buyer, { productId: product._id.toString(), price: 1, total: 1, amount: 1, finalUsd: 1 });
    expect([amount, currency]).toEqual([2000, "USD"]);
  });

  it("are in taka through SSLCommerz in Bangladesh", async () => {
    const { amount, currency, tran } = await openPayment(buyer, { productId: product._id.toString() }, { "X-Region": "BD" });
    expect([amount, currency]).toEqual([244_000, "BDT"]);
    expect((await payments.findOne({ transactionId: tran }))!.gateway).toBe("sslcommerz");
  });

  it("take a coupon off once, only in its category and before it expires", async () => {
    const productId = product._id.toString();
    expect((await call("post", "/checkout/quote", buyer, { productId, coupon: "save10" })).body.data).toMatchObject({ subtotal: 2500, total: 1800 });
    expect((await call("post", "/checkout/quote", buyer, { productId, coupon: "OLD10" })).body.error.code).toBe("INVALID_COUPON");
    expect((await call("post", "/checkout/quote", buyer, { productId, coupon: "NOPE" })).body.error.code).toBe("INVALID_COUPON");
    const elsewhere = await makeProduct(seller, await makeCategory(`Books ${Math.random()}`));
    expect((await call("post", "/checkout/quote", buyer, { productId: elsewhere._id.toString(), coupon: "SAVE10" })).body.error.code).toBe("INVALID_COUPON");

    const { tran } = await openPayment(buyer, { productId, coupon: "SAVE10" });
    fake.says = { state: "paid" };
    await call("get", `/payments/stripe/return?tran_id=${tran}`);
    expect((await categories.findOne({ _id: category._id }))!.coupons[0]!.usedCount).toBe(1);
    const late = await makeUser("buyer");
    expect((await call("post", "/checkout/quote", late, { productId, coupon: "SAVE10" })).body.error.code).toBe("INVALID_COUPON");
  });
});

describe("a payment", () => {
  it("counts only when the gateway confirms it, and only once", async () => {
    await users.updateOne({ _id: buyer._id }, { $set: { cart: [{ productId: product._id, addedAt: new Date() }] } });
    const { tran } = await openPayment(buyer, {});
    // The browser says "success", but the gateway doesn't.
    await call("get", `/payments/stripe/return?tran_id=${tran}`);
    expect(await orderOf(tran)).toMatchObject({ paymentStatus: "unpaid", orderStatus: "pending" });
    expect((await call("get", "/downloads", buyer)).body.data).toHaveLength(0);

    fake.says = { state: "paid" };
    const answers = await Promise.all([1, 2, 3, 4].map(() => call("get", `/payments/stripe/return?tran_id=${tran}`)));
    for (const res of answers) {
      expect(res.status).toBe(303);
      expect(res.headers.location).toBe(`http://localhost:3000/payment/success?tran=${tran}`);
    }
    expect(await orderOf(tran)).toMatchObject({ paymentStatus: "paid", orderStatus: "completed", totalUsd: 2000 });
    expect((await products.findOne({ _id: product._id }))!.totalSales).toBe(1);
    expect((await users.findOne({ _id: buyer._id }))!.cart).toEqual([]);
    const sales = (await call("get", "/seller/sales", seller)).body.data.filter((row: { product: { slug: string } }) => row.product.slug === product.slug);
    expect(sales).toHaveLength(1);
  });

  it("is refused when the amount or currency differs", async () => {
    for (const wrong of [{ amount: 1 }, { currency: "BDT" }]) {
      const { tran } = await openPayment(buyer, { productId: product._id.toString() });
      fake.says = { state: "paid", ...wrong };
      const res = await call("get", `/payments/stripe/return?tran_id=${tran}`);
      expect(res.headers.location).toContain("/payment/failed");
      expect((await payments.findOne({ transactionId: tran }))!).toMatchObject({ status: "failed", validation: { result: "AMOUNT_MISMATCH" } });
      expect((await orderOf(tran))!.paymentStatus).toBe("failed");
      fake.says = {};
    }
  });

  it("can fail or be cancelled without giving anything away", async () => {
    const failed = await openPayment(buyer, { productId: product._id.toString() }, { "X-Region": "BD" });
    const res = await call("post", "/payments/sslcommerz/fail", null, { tran_id: failed.tran });
    expect(res.headers.location).toContain("/payment/failed");
    const cancelled = await openPayment(buyer, { productId: product._id.toString() });
    expect((await call("get", `/payments/stripe/cancel?tran_id=${cancelled.tran}`)).headers.location).toContain("/payment/cancelled");
    expect([(await orderOf(failed.tran))!.orderStatus, (await orderOf(cancelled.tran))!.orderStatus]).toEqual(["failed", "cancelled"]);
    expect((await call("get", "/downloads", buyer)).body.data).toHaveLength(0);
  });

  it("can't be undone by a fake failure message", async () => {
    const tran = await buy(buyer, product);
    await call("get", `/payments/stripe/cancel?tran_id=${tran}`);
    expect((await orderOf(tran))!.paymentStatus).toBe("paid");
  });

  it("ignores unknown transactions", async () => {
    expect((await call("get", "/payments/stripe/return?tran_id=TXN-NOPE")).headers.location).toContain("/payment/failed");
  });

  it("listens to webhooks only when Stripe signed them", async () => {
    const { tran } = await openPayment(buyer, { productId: product._id.toString() });
    fake.says = { state: "paid" };
    const body = JSON.stringify({ id: "evt_1", object: "event", type: "checkout.session.completed", data: { object: { client_reference_id: tran } } });
    const send = (signature?: string) =>
      request(createApp()).post("/api/v1/payments/stripe/webhook").set({ "Content-Type": "application/json", ...(signature && { "Stripe-Signature": signature }) }).send(body);
    expect((await send()).status).toBe(400);
    expect((await send(Stripe.webhooks.generateTestHeaderString({ payload: body, secret: "whsec_someone_else" }))).status).toBe(400);
    expect((await orderOf(tran))!.paymentStatus).toBe("unpaid");
    expect((await send(Stripe.webhooks.generateTestHeaderString({ payload: body, secret: "whsec_test" }))).status).toBe(200);
    expect((await orderOf(tran))!.paymentStatus).toBe("paid");
  });

  it("can't be marked as paid by an admin", async () => {
    const { tran } = await openPayment(buyer, { productId: product._id.toString() });
    expect((await call("post", `/admin/payments/${tran}/check`, admin, { status: "paid" })).body.data.status).toBe("initiated");
    expect((await orderOf(tran))!.paymentStatus).toBe("unpaid");
  });
});

describe("after buying", () => {
  it("only the buyer can download and see the order", async () => {
    const tran = await buy(buyer, product);
    const order = (await orderOf(tran))!;
    const other = await makeUser("buyer");
    const path = `/downloads/${order._id}/${product._id}`;
    expect((await call("post", path, buyer)).body.data.url).toContain("https://");
    expect((await call("post", path, other)).status).toBe(404);
    expect((await call("post", path)).status).toBe(401);
    expect((await call("get", `/orders/${order._id}`, other)).status).toBe(404);
    expect((await call("get", `/orders/${order._id}`, buyer)).status).toBe(200);
  });

  it("the same product can't be bought twice, and nobody buys their own", async () => {
    await buy(buyer, product);
    const productId = product._id.toString();
    expect((await call("post", "/checkout", buyer, { productId })).body.error.code).toBe("ALREADY_OWNED");
    expect((await call("post", "/checkout", seller, { productId })).status).toBe(400);
  });

  it("a sold product is archived instead of deleted, and the buyer keeps it", async () => {
    const tran = await buy(buyer, product);
    await call("delete", `/seller/products/${product._id}`, seller);
    expect((await products.findOne({ _id: product._id }))!.status).toBe("archived");
    expect((await call("get", `/products/${product.slug}`)).status).toBe(404);
    expect((await call("post", `/downloads/${(await orderOf(tran))!._id}/${product._id}`, buyer)).status).toBe(200);
  });

  it("one honest review per buyer, and the average follows", async () => {
    const productId = product._id.toString();
    const review = { productId, rating: 4, comment: "Clear, useful and well made." };
    expect((await call("post", "/reviews", buyer, review)).status).toBe(403);
    await buy(buyer, product);
    const made = await call("post", "/reviews", buyer, review);
    expect(made.status).toBe(201);
    expect((await call("post", "/reviews", buyer, review)).status).toBe(409);
    const other = await makeUser("buyer");
    await buy(other, product);
    await call("post", "/reviews", other, { ...review, rating: 1 });
    expect(await products.findOne({ _id: product._id })).toMatchObject({ ratingAvg: 2.5, ratingCount: 2 });
    expect((await call("patch", `/reviews/${made.body.data.id}`, other, { rating: 1, comment: "Not my review at all." })).status).toBe(404);

    expect((await call("delete", `/admin/reviews/${made.body.data.id}`, admin, { reason: "Written about another product." })).status).toBeLessThan(300);
    expect(await products.findOne({ _id: product._id })).toMatchObject({ ratingAvg: 1, ratingCount: 1 });
  });

  it("the numbers on the dashboards count confirmed money only", async () => {
    const before = (await call("get", "/stats/admin", admin)).body.data;
    await openPayment(buyer, { productId: product._id.toString() });
    expect((await call("get", "/stats/admin", admin)).body.data.revenue).toEqual(before.revenue);
    await buy(buyer, product);
    const after = (await call("get", "/stats/admin", admin)).body.data;
    expect(after.revenue.USD - before.revenue.USD).toBe(2000);
    expect((await call("get", "/stats/buyer", buyer)).body.data).toMatchObject({ purchases: 1, spent: { USD: 2000 } });
  });
});
