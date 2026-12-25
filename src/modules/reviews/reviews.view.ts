import type { Filter } from "mongodb";
import { reviews, users } from "../../config/database.js";
import { paginate, type ListQuery } from "../../lib/list.js";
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

/** With the picture that every buyer has today. The one in the review is from the day it was written, and only stays for accounts that are gone. */
export async function reviewViews(docs: ReviewDoc[]) {
  const people = await users.find({ _id: { $in: docs.map((review) => review.buyerId) } }, { projection: { image: 1 } }).toArray();
  const images = new Map(people.map(({ _id, image }) => [_id.toString(), image ?? null]));
  return docs.map((review) => {
    const now = images.get(review.buyerId.toString());
    return reviewView(now === undefined ? review : { ...review, buyerImage: now });
  });
}

/** One page of reviews, newest first. */
export async function reviewPage(filter: Filter<ReviewDoc>, query: ListQuery) {
  const page = await paginate(reviews, filter, newest, query, (review) => review);
  return { ...page, data: await reviewViews(page.data) };
}
