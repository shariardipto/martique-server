import { Router } from "express";
import type { Filter } from "mongodb";
import { z } from "zod";
import { orders, payments, products } from "../../config/database.js";
import { temporaryLink } from "../../integrations/blob.js";
import { notFound } from "../../lib/api-error.js";
import { idParam } from "../../lib/ids.js";
import { contains, listQuery, paginate, toPage } from "../../lib/list.js";
import { moneyView } from "../../lib/money.js";
import { currentUser, verifyAdmin, verifyBuyer, verifySeller } from "../../middleware/auth.js";
import type { OrderDoc } from "../../types.js";
import { paymentView } from "../payments/payments.routes.js";

const orderView = (order: OrderDoc) => ({
  id: order._id.toString(),
  orderNo: order.orderNo,
  buyer: { name: order.buyer.name, email: order.buyer.email },
  currency: order.currency,
  subtotal: order.subtotal,
  discount: order.discount,
  total: order.total,
  couponCode: order.couponCode ?? null,
  paymentStatus: order.paymentStatus,
  orderStatus: order.orderStatus,
  paidAt: order.paidAt ?? null,
  createdAt: order.createdAt,
  items: order.items.map((item) => ({
    productId: item.productId.toString(),
    name: item.name,
    slug: item.slug,
    thumbnail: item.thumbnail,
    sellerName: item.sellerName,
    amount: moneyView(item.finalUsd),
  })),
});

async function withPayment(order: OrderDoc | null) {
  if (!order) throw notFound("Order");
  const payment = await payments.findOne({ orderId: order._id }, { sort: { createdAt: -1 } });
  return { ...orderView(order), payment: payment && paymentView(payment) };
}

const orderQuery = listQuery.extend({
  status: z.enum(["pending", "completed", "failed", "cancelled"]).optional().catch(undefined),
});

export const buyerOrders = Router();
buyerOrders.use(verifyBuyer);
buyerOrders.get("/", async (req, res) => {
  const query = orderQuery.parse(req.query);
  const filter: Filter<OrderDoc> = {
    "buyer.id": currentUser(req)._id,
    ...(query.status && { orderStatus: query.status }),
    ...(query.q && { $or: [{ orderNo: contains(query.q) }, { "items.name": contains(query.q) }] }),
  };
  res.json(await paginate(orders, filter, { createdAt: -1, _id: -1 }, query, orderView));
});
/** Used by the payment result pages. */
buyerOrders.get("/by-payment/:transactionId", async (req, res) => {
  const payment = await payments.findOne({
    transactionId: req.params.transactionId,
    "buyer.id": currentUser(req)._id,
  });
  if (!payment) throw notFound("Payment");
  res.json({ data: await withPayment(await orders.findOne({ _id: payment.orderId })) });
});
buyerOrders.get("/:id", async (req, res) => {
  const filter = { _id: idParam(req.params.id, "Order"), "buyer.id": currentUser(req)._id };
  res.json({ data: await withPayment(await orders.findOne(filter)) });
});

export const adminOrders = Router();
adminOrders.use(verifyAdmin);
adminOrders.get("/", async (req, res) => {
  const query = orderQuery.parse(req.query);
  const filter: Filter<OrderDoc> = {
    ...(query.status && { orderStatus: query.status }),
    ...(query.q && { $or: [{ orderNo: contains(query.q) }, { "buyer.email": contains(query.q) }] }),
  };
  res.json(await paginate(orders, filter, { createdAt: -1, _id: -1 }, query, orderView));
});
adminOrders.get("/:id", async (req, res) => {
  res.json({ data: await withPayment(await orders.findOne({ _id: idParam(req.params.id, "Order") })) });
});

/** The buyer's library: every product from every paid order. */
export const downloads = Router();
downloads.use(verifyBuyer);
downloads.get("/", async (req, res) => {
  const items = await orders
    .aggregate([
      { $match: { "buyer.id": currentUser(req)._id, paymentStatus: "paid" } },
      { $unwind: "$items" },
      { $lookup: { from: "products", localField: "items.productId", foreignField: "_id", as: "product" } },
      { $set: { product: { $first: "$product" } } },
      { $sort: { paidAt: -1 } },
      {
        $project: {
          _id: 0,
          orderId: { $toString: "$_id" },
          orderNo: 1,
          paidAt: 1,
          productId: { $toString: "$items.productId" },
          name: "$items.name",
          slug: "$items.slug",
          thumbnail: "$items.thumbnail",
          sellerName: "$items.sellerName",
          hue: { $ifNull: ["$product.theme.hue", null] },
          downloadCount: "$items.downloadCount",
          lastDownloadedAt: { $ifNull: ["$items.lastDownloadedAt", null] },
          available: { $eq: [{ $type: "$product.file.storageKey" }, "string"] },
          onSale: { $eq: ["$product.status", "approved"] },
          file: { type: "$product.file.type", size: "$product.file.size" },
          update: { $ifNull: [{ $last: "$product.updates" }, null] },
        },
      },
    ])
    .toArray();
  res.json({
    data: items.map((item) => ({
      ...item,
      // New since the buyer last downloaded it, or since they bought it.
      hasUpdate: Boolean(item.update && item.update.date > (item.lastDownloadedAt ?? item.paidAt)),
    })),
  });
});
downloads.post("/:orderId/:productId", async (req, res) => {
  const _id = idParam(req.params.orderId, "Order");
  const productId = idParam(req.params.productId, "Product");
  const order = await orders.findOne({
    _id,
    "buyer.id": currentUser(req)._id,
    paymentStatus: "paid",
    "items.productId": productId,
  });
  const product = order && (await products.findOne({ _id: productId }));
  if (!product) throw notFound("Download");
  const url = await temporaryLink(product.file.storageKey);
  await orders.updateOne(
    { _id },
    { $inc: { "items.$[item].downloadCount": 1 }, $set: { "items.$[item].lastDownloadedAt": new Date() } },
    { arrayFilters: [{ "item.productId": productId }] },
  );
  res.json({ data: { url } });
});

/** One row per product sold. Filtering after $unwind keeps other sellers' items out of shared orders. */
export const sellerSales = Router();
sellerSales.use(verifySeller);
sellerSales.get("/", async (req, res) => {
  const query = listQuery.parse(req.query);
  const sellerId = currentUser(req)._id;
  const [result] = await orders
    .aggregate([
      { $match: { "items.sellerId": sellerId, paymentStatus: "paid" } },
      { $unwind: "$items" },
      {
        $match: {
          "items.sellerId": sellerId,
          ...(query.q && { $or: [{ orderNo: contains(query.q) }, { "items.name": contains(query.q) }] }),
        },
      },
      { $sort: { paidAt: -1, _id: -1 } },
      {
        $facet: {
          rows: [{ $skip: (query.page - 1) * query.limit }, { $limit: query.limit }],
          totals: [
            {
              $group: {
                _id: null,
                count: { $sum: 1 },
                gross: { $sum: "$items.finalUsd" },
                commission: { $sum: "$items.commissionUsd" },
                net: { $sum: "$items.netUsd" },
              },
            },
          ],
        },
      },
    ])
    .toArray();
  const totals = result?.totals[0] ?? { count: 0, gross: 0, commission: 0, net: 0 };
  const rows = ((result?.rows ?? []) as (Omit<OrderDoc, "items"> & { items: OrderDoc["items"][number] })[]).map(
    ({ orderNo, paidAt, items }) => ({
      id: `${orderNo}-${items.productId}`,
      orderNo,
      paidAt,
      product: { name: items.name, slug: items.slug, thumbnail: items.thumbnail },
      quantity: items.quantity,
      gross: moneyView(items.finalUsd),
      commission: moneyView(items.commissionUsd),
      net: moneyView(items.netUsd),
    }),
  );
  res.json({
    ...toPage(rows, totals.count, query),
    totals: { gross: moneyView(totals.gross), commission: moneyView(totals.commission), net: moneyView(totals.net) },
  });
});
