import { ObjectId } from "mongodb";
import { z } from "zod";
import { categories, orders, payments, products } from "../../config/database.js";
import { env } from "../../config/env.js";
import type { Gateways } from "../../integrations/gateway.js";
import { sslcommerzGateway } from "../../integrations/sslcommerz.js";
import { stripeGateway } from "../../integrations/stripe.js";
import { badRequest, conflict, unavailable } from "../../lib/api-error.js";
import { objectId, readableId } from "../../lib/ids.js";
import { currencyFor, fromUsd, gatewayFor, splitSale } from "../../lib/money.js";
import type { Currency, Gateway, OrderDoc, PaymentDoc, Region, UserDoc } from "../../types.js";
import { ownedProducts } from "../cart/cart.routes.js";
import { onSale } from "../products/products.service.js";

export const gateways: Gateways = { stripe: stripeGateway, sslcommerz: sslcommerzGateway };

/** The browser says what to buy, never what it costs or how it's paid. */
export const checkoutSchema = z.object({
  productId: objectId.optional(),
  coupon: z.string().trim().toUpperCase().max(24).optional(),
});
type CheckoutInput = z.infer<typeof checkoutSchema>;

/** Taka and SSLCommerz in Bangladesh, dollars and Stripe elsewhere. If one is down, the other takes over. */
function methodFor(region: Region): { gateway: Gateway; currency: Currency } {
  const gateway = gatewayFor(region);
  if (gateways[gateway].ready()) return { gateway, currency: currencyFor(region) };
  if (gateways.stripe.ready()) return { gateway: "stripe", currency: "USD" };
  throw unavailable("Payments aren't set up yet.");
}

async function findCoupon(code: string, buyerId: ObjectId) {
  const category = await categories.findOne({ "coupons.code": code });
  const coupon = category?.coupons.find((item) => item.code === code);
  if (!category || !coupon?.active) throw badRequest("This coupon code isn't valid.", "INVALID_COUPON");
  if (coupon.expiresAt < new Date()) throw badRequest("This coupon has expired.", "INVALID_COUPON");
  if (coupon.usedCount >= coupon.usageLimit) throw badRequest("This coupon has been used up.", "INVALID_COUPON");
  if (await orders.findOne({ "buyer.id": buyerId, couponCode: code, paymentStatus: "paid" })) {
    throw badRequest("You've already used this coupon.", "INVALID_COUPON");
  }
  return { code, percent: coupon.percent, categoryId: category._id, categoryName: category.name };
}

/** Works out the whole order from the database. Used for the summary and again for the real order. */
export async function quote(user: UserDoc, region: Region, input: CheckoutInput) {
  const wanted = input.productId ? [input.productId] : (user.cart ?? []).map((item) => item.productId);
  const [found, owned, coupon] = await Promise.all([
    products.find({ ...onSale, _id: { $in: wanted }, sellerId: { $ne: user._id } }).toArray(),
    ownedProducts(user._id),
    input.coupon ? findCoupon(input.coupon, user._id) : null,
  ]);
  // The newest product in the cart first, as on the cart page.
  const place = (id: ObjectId) => wanted.findIndex((one) => one.equals(id));
  const lines = found.filter((product) => !owned.has(product._id.toString())).sort((a, b) => place(b._id) - place(a._id));
  if (!lines.length) {
    if (input.productId && owned.has(input.productId.toString())) {
      throw conflict("You already own this product. Find it in your purchases.", "ALREADY_OWNED");
    }
    throw badRequest(input.productId ? "This product isn't for sale right now." : "Your cart is empty.", "NOTHING_TO_BUY");
  }
  if (coupon && !lines.some((line) => line.categoryId.equals(coupon.categoryId))) {
    throw badRequest(`This coupon only works on ${coupon.categoryName}.`, "INVALID_COUPON");
  }

  const { gateway, currency } = methodFor(region);
  const items = lines.map((product) => {
    const off = coupon && product.categoryId.equals(coupon.categoryId) ? coupon.percent : 0;
    const finalUsd = Math.round((product.finalUsd * (100 - off)) / 100);
    return {
      productId: product._id,
      name: product.name,
      slug: product.slug,
      thumbnail: product.thumbnail,
      sellerId: product.sellerId,
      sellerName: product.sellerName,
      quantity: 1 as const,
      listUsd: product.priceUsd,
      discountUsd: product.priceUsd - finalUsd,
      finalUsd,
      ...splitSale(finalUsd),
      downloadCount: 0,
    };
  });
  const sum = (pick: (item: (typeof items)[number]) => number) => items.reduce((total, item) => total + pick(item), 0);
  const subtotal = sum((item) => fromUsd(item.listUsd, currency));
  const total = sum((item) => fromUsd(item.finalUsd, currency));
  return { items, gateway, currency, subtotal, total, discount: subtotal - total, totalUsd: sum((i) => i.finalUsd), coupon, hues: lines.map((line) => line.theme.hue) };
}

export const quoteView = (result: Awaited<ReturnType<typeof quote>>) => ({
  gateway: result.gateway,
  currency: result.currency,
  subtotal: result.subtotal,
  discount: result.discount,
  total: result.total,
  coupon: result.coupon && { code: result.coupon.code, percent: result.coupon.percent },
  items: result.items.map((item, index) => ({
    id: item.productId.toString(),
    name: item.name,
    slug: item.slug,
    thumbnail: item.thumbnail,
    sellerName: item.sellerName,
    list: fromUsd(item.listUsd, result.currency),
    final: fromUsd(item.finalUsd, result.currency),
    hue: result.hues[index],
  })),
});

export async function startCheckout(user: UserDoc, region: Region, input: CheckoutInput) {
  const { items, gateway, currency, subtotal, discount, total, totalUsd, coupon } = await quote(user, region, input);
  const buyer = { id: user._id, name: user.name, email: user.email };
  const now = new Date();

  const order: OrderDoc = {
    _id: new ObjectId(),
    orderNo: readableId("MQ", 8),
    buyer,
    items,
    currency,
    fxRate: currency === "BDT" ? env.USD_BDT_RATE : 1,
    subtotal,
    discount,
    total,
    totalUsd,
    ...(coupon && { couponCode: coupon.code }),
    paymentStatus: "unpaid",
    orderStatus: "pending",
    createdAt: now,
  };
  const payment: PaymentDoc = {
    _id: new ObjectId(),
    transactionId: readableId("TXN", 18),
    orderId: order._id,
    orderNo: order.orderNo,
    buyer,
    gateway,
    amount: total,
    currency,
    status: "initiated",
    createdAt: now,
  };
  await orders.insertOne(order);
  await payments.insertOne(payment);
  try {
    const { url, ref } = await gateways[gateway].open(payment, order);
    if (ref) await payments.updateOne({ _id: payment._id }, { $set: { gatewayRef: ref } });
    return { url };
  } catch (error) {
    await Promise.all([
      payments.updateOne({ _id: payment._id }, { $set: { status: "failed" } }),
      orders.updateOne({ _id: order._id }, { $set: { paymentStatus: "failed", orderStatus: "failed" } }),
    ]);
    throw error;
  }
}
