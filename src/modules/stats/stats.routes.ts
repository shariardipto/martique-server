import { Router } from "express";
import type { Document } from "mongodb";
import { orders, products, reviews, users } from "../../config/database.js";
import { env } from "../../config/env.js";
import { moneyView } from "../../lib/money.js";
import { currentUser, verifyAdmin, verifyBuyer, verifySeller } from "../../middleware/auth.js";

const TIME_ZONE = "Asia/Dhaka";
const monthOf = (field: string) => ({ $dateToString: { date: field, format: "%Y-%m", timezone: TIME_ZONE } });

/** The last 12 months, oldest first, so charts have no gaps. */
function lastYear() {
  const [year, month] = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit" })
    .format(new Date())
    .split("-")
    .map(Number) as [number, number];
  const keys = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(year, month - 12 + i, 1)).toISOString().slice(0, 7));
  return { keys, from: new Date(`${keys[0]}-01T00:00:00+06:00`) };
}

function fill<T>(keys: string[], rows: Document[], view: (row: Document | undefined) => T) {
  const byMonth = new Map(rows.map((row) => [row._id as string, row]));
  return keys.map((month) => ({ month, ...view(byMonth.get(month)) }));
}

const PAID = { paymentStatus: "paid" } as const;

export const stats = Router();

stats.get("/buyer", ...verifyBuyer, async (req, res) => {
  const buyerId = currentUser(req)._id;
  const [[totals], reviewCount, recent, accessed] = await Promise.all([
    orders
      .aggregate([
        { $match: { "buyer.id": buyerId, ...PAID } },
        { $group: { _id: null, count: { $sum: 1 }, spent: { $sum: "$totalUsd" }, items: { $sum: { $size: "$items" } } } },
      ])
      .toArray(),
    reviews.countDocuments({ buyerId, removed: false }),
    orders
      .find({ "buyer.id": buyerId, ...PAID })
      .sort({ paidAt: -1 })
      .limit(5)
      .toArray(),
    orders
      .aggregate([
        { $match: { "buyer.id": buyerId, ...PAID } },
        { $unwind: "$items" },
        { $match: { "items.lastDownloadedAt": { $exists: true } } },
        { $sort: { "items.lastDownloadedAt": -1 } },
        { $limit: 5 },
        { $project: { _id: 0, name: "$items.name", thumbnail: "$items.thumbnail", at: "$items.lastDownloadedAt" } },
      ])
      .toArray(),
  ]);
  const lastProduct = recent[0] && (await products.findOne({ _id: recent[0].items[0]!.productId }));
  res.json({
    data: {
      purchases: totals?.count ?? 0,
      spent: moneyView(totals?.spent ?? 0),
      downloadable: totals?.items ?? 0,
      reviews: reviewCount,
      hue: lastProduct?.theme.hue ?? null,
      recentPurchases: recent.map((order) => ({
        id: order._id.toString(),
        orderNo: order.orderNo,
        paidAt: order.paidAt,
        currency: order.currency,
        total: order.total,
        items: order.items.map((item) => ({ name: item.name, thumbnail: item.thumbnail })),
      })),
      recentDownloads: accessed,
    },
  });
});

stats.get("/seller", ...verifySeller, async (req, res) => {
  const sellerId = currentUser(req)._id;
  const { keys, from } = lastYear();
  const sold = [
    { $match: { "items.sellerId": sellerId, ...PAID } },
    { $unwind: "$items" },
    { $match: { "items.sellerId": sellerId } },
  ];
  const [byStatus, [rating], [totals], monthly, best] = await Promise.all([
    products.aggregate([{ $match: { sellerId } }, { $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
    reviews
      .aggregate([
        { $match: { sellerId, removed: false } },
        { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } },
      ])
      .toArray(),
    orders
      .aggregate([
        ...sold,
        {
          $group: {
            _id: null,
            sales: { $sum: 1 },
            gross: { $sum: "$items.finalUsd" },
            commission: { $sum: "$items.commissionUsd" },
            net: { $sum: "$items.netUsd" },
          },
        },
      ])
      .toArray(),
    orders
      .aggregate([
        { $match: { paidAt: { $gte: from } } },
        ...sold,
        { $group: { _id: monthOf("$paidAt"), sales: { $sum: 1 }, net: { $sum: "$items.netUsd" } } },
      ])
      .toArray(),
    orders
      .aggregate([
        ...sold,
        {
          $group: {
            _id: "$items.productId",
            name: { $last: "$items.name" },
            thumbnail: { $last: "$items.thumbnail" },
            sales: { $sum: 1 },
            net: { $sum: "$items.netUsd" },
          },
        },
        { $sort: { sales: -1, net: -1 } },
        { $limit: 5 },
        { $lookup: { from: "products", localField: "_id", foreignField: "_id", as: "product" } },
      ])
      .toArray(),
  ]);
  const count = Object.fromEntries(byStatus.map((row) => [row._id, row.count])) as Record<string, number>;
  res.json({
    data: {
      products: {
        total: Object.values(count).reduce((sum, value) => sum + value, 0),
        approved: count.approved ?? 0,
        pending: count.pending ?? 0,
        rejected: count.rejected ?? 0,
        archived: count.archived ?? 0,
      },
      sales: totals?.sales ?? 0,
      gross: moneyView(totals?.gross ?? 0),
      commission: moneyView(totals?.commission ?? 0),
      net: moneyView(totals?.net ?? 0),
      rating: { average: Math.round((rating?.average ?? 0) * 10) / 10, count: rating?.count ?? 0 },
      hue: best[0]?.product[0]?.theme.hue ?? null,
      monthly: fill(keys, monthly, (row) => ({ sales: row?.sales ?? 0, earnings: moneyView(row?.net ?? 0) })),
      bestSellers: best.map((row) => ({
        id: String(row._id),
        name: row.name,
        thumbnail: row.thumbnail,
        slug: row.product[0]?.slug ?? null,
        hue: row.product[0]?.theme.hue ?? null,
        onSale: row.product[0]?.status === "approved",
        sales: row.sales,
        net: moneyView(row.net),
      })),
      // For the preview of a price in the product form.
      takaPerDollar: env.USD_BDT_RATE,
    },
  });
});

stats.get("/admin", ...verifyAdmin, async (_req, res) => {
  const { keys, from } = lastYear();
  const [roles, productCount, pendingProducts, pendingSellers, pendingBadges, orderCount, [revenue], monthly, signups, shelves] =
    await Promise.all([
      users.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]).toArray(),
      products.countDocuments(),
      products.countDocuments({ status: "pending" }),
      users.countDocuments({ "sellerApplication.status": "pending" }),
      users.countDocuments({ "verification.status": "pending" }),
      orders.countDocuments(),
      orders
        .aggregate([
          { $match: PAID },
          { $unwind: "$items" },
          { $group: { _id: null, gross: { $sum: "$items.finalUsd" }, commission: { $sum: "$items.commissionUsd" } } },
        ])
        .toArray(),
      orders
        .aggregate([
          { $match: { ...PAID, paidAt: { $gte: from } } },
          { $group: { _id: monthOf("$paidAt"), sales: { $sum: { $size: "$items" } }, revenue: { $sum: "$totalUsd" } } },
        ])
        .toArray(),
      users
        .aggregate([
          { $match: { createdAt: { $gte: from } } },
          { $group: { _id: monthOf("$createdAt"), users: { $sum: 1 } } },
        ])
        .toArray(),
      products
        .aggregate([
          { $match: { status: { $ne: "archived" } } },
          { $group: { _id: "$categoryName", object: { $first: "$object" }, count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
        ])
        .toArray(),
    ]);
  const role = Object.fromEntries(roles.map((row) => [row._id, row.count])) as Record<string, number>;
  res.json({
    data: {
      users: Object.values(role).reduce((sum, value) => sum + value, 0),
      buyers: role.buyer ?? 0,
      sellers: role.seller ?? 0,
      products: productCount,
      pendingProducts,
      pendingSellers,
      pendingBadges,
      orders: orderCount,
      revenue: moneyView(revenue?.gross ?? 0),
      commission: moneyView(revenue?.commission ?? 0),
      monthly: fill(keys, monthly, (row) => ({ sales: row?.sales ?? 0, revenue: moneyView(row?.revenue ?? 0) })),
      registrations: fill(keys, signups, (row) => ({ users: row?.users ?? 0 })),
      categories: shelves.map((row) => ({ name: row._id as string, object: row.object as string, count: row.count as number })),
    },
  });
});
