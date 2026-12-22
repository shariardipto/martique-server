import { Router } from "express";
import { MongoServerError, ObjectId, type Filter } from "mongodb";
import { z } from "zod";
import { orders, products, reviews } from "../../config/database.js";
import { conflict, forbidden, notFound } from "../../lib/api-error.js";
import { idParam, objectId } from "../../lib/ids.js";
import { contains, listQuery, paginate } from "../../lib/list.js";
import { reason } from "../../lib/moderation.js";
import { currentUser, verifyAdmin, verifyBuyer, verifySeller } from "../../middleware/auth.js";
import type { ReviewDoc } from "../../types.js";

const reviewSchema = z.object({
  rating: z.number().int().min(1, "Choose a rating").max(5),
  comment: z.string().trim().min(10, "Write at least 10 characters").max(800, "Use 800 characters or fewer"),
});

const reviewView = (review: ReviewDoc) => ({
  id: review._id.toString(),
  product: { id: review.productId.toString(), name: review.productName, slug: review.productSlug },
  buyer: { name: review.buyerName, image: review.buyerImage ?? null },
  rating: review.rating,
  comment: review.comment,
  removed: review.removed,
  moderationReason: review.moderationReason ?? null,
  createdAt: review.createdAt,
  updatedAt: review.updatedAt,
});

/** Keeps the average on the product, so lists can filter and sort by it quickly. */
async function updateRating(productId: ObjectId) {
  const [result] = await reviews
    .aggregate<{ average: number; count: number }>([
      { $match: { productId, removed: false } },
      { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } },
    ])
    .toArray();
  await products.updateOne(
    { _id: productId },
    { $set: { ratingAvg: Math.round((result?.average ?? 0) * 10) / 10, ratingCount: result?.count ?? 0 } },
  );
}

const reviewQuery = listQuery.extend({
  rating: z.coerce.number().int().min(1).max(5).optional().catch(undefined),
  product: objectId.optional().catch(undefined),
});
const newest = { createdAt: -1, _id: -1 } as const;

export const publicReviews = Router();
publicReviews.get("/latest", async (_req, res) => {
  const docs = await reviews.find({ removed: false, rating: { $gte: 4 } }).sort(newest).limit(6).toArray();
  res.json({ data: docs.map(reviewView) });
});
publicReviews.get("/product/:productId", async (req, res) => {
  const productId = idParam(req.params.productId, "Product");
  res.json(await paginate(reviews, { productId, removed: false }, newest, reviewQuery.parse(req.query), reviewView));
});

export const buyerReviews = Router();
buyerReviews.use(verifyBuyer);

buyerReviews.get("/mine", async (req, res) => {
  const filter = { buyerId: currentUser(req)._id };
  res.json(await paginate(reviews, filter, newest, reviewQuery.parse(req.query), reviewView));
});

/** Bought, but not reviewed yet. */
buyerReviews.get("/eligible", async (req, res) => {
  const user = currentUser(req);
  const done = await reviews.distinct("productId", { buyerId: user._id });
  const items = await orders
    .aggregate([
      { $match: { "buyer.id": user._id, paymentStatus: "paid" } },
      { $unwind: "$items" },
      { $match: { "items.productId": { $nin: done }, "items.sellerId": { $ne: user._id } } },
      { $sort: { paidAt: -1 } },
      {
        $project: {
          _id: 0,
          id: { $toString: "$items.productId" },
          name: "$items.name",
          slug: "$items.slug",
          thumbnail: "$items.thumbnail",
        },
      },
    ])
    .toArray();
  res.json({ data: items });
});

buyerReviews.post("/", async (req, res) => {
  const user = currentUser(req);
  const { productId, rating, comment } = reviewSchema.extend({ productId: objectId }).parse(req.body);
  const [order, product] = await Promise.all([
    orders.findOne({ "buyer.id": user._id, paymentStatus: "paid", "items.productId": productId }),
    products.findOne({ _id: productId }),
  ]);
  if (!product) throw notFound("Product");
  if (product.sellerId.equals(user._id)) throw forbidden("You can't review your own product.");
  if (!order) throw forbidden("Only people who bought this product can review it.");

  const now = new Date();
  const review: ReviewDoc = {
    _id: new ObjectId(),
    productId,
    productName: product.name,
    productSlug: product.slug,
    sellerId: product.sellerId,
    orderId: order._id,
    buyerId: user._id,
    buyerName: user.name,
    buyerImage: user.image ?? null,
    rating,
    comment,
    removed: false,
    createdAt: now,
    updatedAt: now,
  };
  await reviews.insertOne(review).catch((error) => {
    // The database itself allows one review per buyer and product.
    if (error instanceof MongoServerError && error.code === 11000) throw conflict("You've already reviewed this product.");
    throw error;
  });
  await updateRating(productId);
  res.status(201).json({ data: reviewView(review) });
});

buyerReviews.patch("/:id", async (req, res) => {
  const review = await reviews.findOneAndUpdate(
    { _id: idParam(req.params.id, "Review"), buyerId: currentUser(req)._id, removed: false },
    { $set: { ...reviewSchema.parse(req.body), updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!review) throw notFound("Review");
  await updateRating(review.productId);
  res.json({ data: reviewView(review) });
});

buyerReviews.delete("/:id", async (req, res) => {
  const review = await reviews.findOneAndDelete({
    _id: idParam(req.params.id, "Review"),
    buyerId: currentUser(req)._id,
    removed: false,
  });
  if (!review) throw notFound("Review");
  await updateRating(review.productId);
  res.status(204).end();
});

/** Sellers can read their reviews, and nothing else. */
export const sellerReviews = Router();
sellerReviews.use(verifySeller);
sellerReviews.get("/", async (req, res) => {
  const query = reviewQuery.parse(req.query);
  const filter: Filter<ReviewDoc> = {
    sellerId: currentUser(req)._id,
    removed: false,
    ...(query.rating && { rating: query.rating }),
    ...(query.product && { productId: query.product }),
  };
  res.json(await paginate(reviews, filter, newest, query, reviewView));
});

export const adminReviews = Router();
adminReviews.use(verifyAdmin);
adminReviews.get("/", async (req, res) => {
  const query = reviewQuery.parse(req.query);
  const filter: Filter<ReviewDoc> = {
    ...(query.rating && { rating: query.rating }),
    ...(query.q && {
      $or: [{ productName: contains(query.q) }, { buyerName: contains(query.q) }, { comment: contains(query.q) }],
    }),
  };
  res.json(await paginate(reviews, filter, newest, query, reviewView));
});
adminReviews.delete("/:id", async (req, res) => {
  const body = z.object({ reason }).parse(req.body);
  const review = await reviews.findOneAndUpdate(
    { _id: idParam(req.params.id, "Review"), removed: false },
    { $set: { removed: true, moderationReason: body.reason } },
  );
  if (!review) throw notFound("Review");
  await updateRating(review.productId);
  res.status(204).end();
});
