import type { ReviewDoc } from "../../types.js";

export const newest = { createdAt: -1, _id: -1 } as const;

export const reviewView = (review: ReviewDoc) => ({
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
