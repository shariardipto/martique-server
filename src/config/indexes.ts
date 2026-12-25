import { categories, orders, payments, products, reviews, users } from "./database.js";

/** Indexes follow the queries the API really runs. Safe to run again. */
export async function createIndexes() {
  await users.createIndexes([
    { key: { email: 1 }, unique: true },
    { key: { "store.slug": 1 }, unique: true, partialFilterExpression: { "store.slug": { $exists: true } } },
    { key: { role: 1, status: 1 } },
    { key: { "sellerApplication.status": 1, "sellerApplication.submittedAt": -1 } },
    { key: { createdAt: -1 } },
    { key: { "featured.place": 1 }, sparse: true },
  ]);
  await categories.createIndexes([
    { key: { slug: 1 }, unique: true },
    { key: { active: 1, order: 1 } },
    { key: { "coupons.code": 1 } },
  ]);
  await products.createIndexes([
    { key: { slug: 1 }, unique: true },
    { key: { status: 1, createdAt: -1 } },
    { key: { status: 1, finalUsd: 1 } },
    { key: { status: 1, totalSales: -1 } },
    { key: { status: 1, categorySlug: 1, finalUsd: 1 } },
    { key: { sellerId: 1, status: 1 } },
    { key: { "featured.place": 1 }, sparse: true },
  ]);
  await orders.createIndexes([
    { key: { orderNo: 1 }, unique: true },
    { key: { "buyer.id": 1, createdAt: -1 } },
    { key: { "buyer.email": 1 } },
    { key: { "items.sellerId": 1, paidAt: -1 } },
    { key: { "items.productId": 1, paymentStatus: 1 } },
    { key: { paymentStatus: 1, paidAt: -1 } },
  ]);
  await payments.createIndexes([
    { key: { transactionId: 1 }, unique: true },
    { key: { orderId: 1 } },
    { key: { status: 1, createdAt: -1 } },
  ]);
  await reviews.createIndexes([
    { key: { productId: 1, buyerId: 1 }, unique: true },
    { key: { productId: 1, createdAt: -1 } },
    { key: { sellerId: 1, rating: 1 } },
    { key: { buyerId: 1, createdAt: -1 } },
  ]);
}
