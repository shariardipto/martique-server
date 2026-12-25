import type { Filter, ObjectId } from "mongodb";
import { z } from "zod";
import { products, reviews, settings, users } from "../../config/database.js";
import { conflict, notFound } from "../../lib/api-error.js";
import { slugify } from "../../lib/ids.js";
import { contains, paginate, toPage, type ListQuery } from "../../lib/list.js";
import type { Decision } from "../../lib/moderation.js";
import type { CreatorChoice, UserDoc } from "../../types.js";
import { onSale } from "../products/products.service.js";
import { newest, reviewView } from "../reviews/reviews.view.js";

const optionalLink = z.union([
  z.literal(""),
  z.url("Enter a full link, starting with https://").startsWith("https://", "The link must start with https://"),
]);

export const applicationSchema = z.object({
  storeName: z.string().trim().min(3, "Use at least 3 characters").max(40, "Use 40 characters or fewer"),
  storeDescription: z.string().trim().min(30, "Use at least 30 characters").max(600, "Use 600 characters or fewer"),
  portfolioUrl: optionalLink.optional(),
  focus: z.string().trim().min(2, "Choose what you'll sell").max(60),
});

export const storeSchema = z.object({
  description: z.string().trim().min(30, "Use at least 30 characters").max(600, "Use 600 characters or fewer"),
  contactEmail: z.union([z.literal(""), z.email("Enter a valid email address")]).default(""),
  links: z
    .object({ website: optionalLink, x: optionalLink, dribbble: optionalLink, github: optionalLink })
    .partial()
    .default({}),
});

export const verificationSchema = z.object({
  legalName: z.string().trim().min(3, "Enter your full legal name").max(80),
  country: z.string().trim().min(2, "Enter your country").max(60),
  proofUrl: z.url("Enter a full link, starting with https://").startsWith("https://", "The link must start with https://"),
  note: z.string().trim().max(400).optional(),
});

export async function applyToSell(user: UserDoc, input: z.infer<typeof applicationSchema>) {
  const { matchedCount } = await users.updateOne(
    { _id: user._id, role: "buyer", "sellerApplication.status": { $nin: ["pending", "approved"] } },
    { $set: { sellerApplication: { ...input, status: "pending", submittedAt: new Date() }, updatedAt: new Date() } },
  );
  if (!matchedCount) throw conflict("You already have an application, or you're already a seller.");
}

export async function newStore(name: string, description: string): Promise<NonNullable<UserDoc["store"]>> {
  const base = slugify(name);
  const taken = await users.findOne({ "store.slug": base }, { projection: { _id: 1 } });
  return {
    slug: taken ? `${base}-${crypto.randomUUID().slice(0, 5)}` : base,
    name,
    description,
    links: {},
    verified: false,
  };
}

/** Approval is one of the only two ways to become a seller. The other is an admin changing the role. */
export async function decideApplication(userId: ObjectId, input: Decision) {
  const pending = { _id: userId, role: "buyer" as const, "sellerApplication.status": "pending" as const };
  const user = await users.findOne(pending);
  if (!user?.sellerApplication) throw conflict("This application was already decided. Refresh the page.");
  const now = new Date();
  const { storeName, storeDescription } = user.sellerApplication;

  const { matchedCount } = await users.updateOne(
    pending,
    input.decision === "approve"
      ? {
          $set: {
            role: "seller",
            store: user.store ?? (await newStore(storeName, storeDescription)),
            "sellerApplication.status": "approved",
            "sellerApplication.decidedAt": now,
            updatedAt: now,
          },
          $unset: { "sellerApplication.reason": "" },
        }
      : {
          $set: {
            "sellerApplication.status": "rejected",
            "sellerApplication.reason": input.reason,
            "sellerApplication.decidedAt": now,
            updatedAt: now,
          },
        },
  );
  if (!matchedCount) throw conflict("This application was already decided. Refresh the page.");
  if (input.decision === "approve") await products.updateMany({ sellerId: userId }, { $unset: { hidden: "" } });
}

export async function requestBadge(seller: UserDoc, input: z.infer<typeof verificationSchema>) {
  const { matchedCount } = await users.updateOne(
    { _id: seller._id, role: "seller", "verification.status": { $nin: ["pending", "approved"] } },
    { $set: { verification: { ...input, status: "pending", submittedAt: new Date() } } },
  );
  if (!matchedCount) throw conflict("You already have a verification request.");
}

export async function decideBadge(userId: ObjectId, input: Decision) {
  const approve = input.decision === "approve";
  const { matchedCount } = await users.updateOne(
    { _id: userId, role: "seller", "verification.status": "pending" },
    {
      $set: {
        "verification.status": approve ? "approved" : "rejected",
        "verification.decidedAt": new Date(),
        "store.verified": approve,
        ...(input.decision === "reject" && { "verification.reason": input.reason }),
      },
    },
  );
  if (!matchedCount) throw conflict("This request was already decided. Refresh the page.");
}

const open = { role: "seller" as const, status: "active" as const, store: { $exists: true } };

export interface Creator {
  name: string;
  slug: string;
  description: string;
  verified: boolean;
  image: string | null;
  productCount: number;
  totalSales: number;
  rating: number;
  ratingCount: number;
  hue: number;
  /** Their three best-selling products. */
  works: { name: string; slug: string; thumbnail: string }[];
  [more: string]: unknown;
}

interface Which {
  match?: Filter<UserDoc>;
  /** Only shops with something on sale. */
  selling?: boolean;
  skip?: number;
  limit?: number;
}

/** Open shops, best sellers first. */
export async function creators({ match = {}, selling, skip = 0, limit = 4 }: Which = {}) {
  return users
    .aggregate<Creator>([
      { $match: { ...match, ...open } },
      {
        $lookup: {
          from: "products",
          localField: "_id",
          foreignField: "sellerId",
          pipeline: [
            { $match: onSale },
            { $sort: { totalSales: -1, _id: 1 } },
            { $project: { _id: 0, name: 1, slug: 1, thumbnail: 1, totalSales: 1, ratingAvg: 1, ratingCount: 1, hue: "$theme.hue" } },
          ],
          as: "items",
        },
      },
      ...(selling ? [{ $match: { "items.0": { $exists: true } } }] : []),
      {
        $project: {
          _id: 0,
          name: "$store.name",
          slug: "$store.slug",
          description: "$store.description",
          links: { $ifNull: ["$store.links", {}] },
          contactEmail: { $ifNull: ["$store.contactEmail", null] },
          verified: "$store.verified",
          image: { $ifNull: ["$image", null] },
          bio: { $ifNull: ["$bio", null] },
          joinedAt: "$createdAt",
          productCount: { $size: "$items" },
          totalSales: { $sum: "$items.totalSales" },
          ratingCount: { $sum: "$items.ratingCount" },
          ratingSum: {
            $sum: { $map: { input: "$items", in: { $multiply: ["$$this.ratingAvg", "$$this.ratingCount"] } } },
          },
          hue: { $ifNull: [{ $first: "$items.hue" }, 195] },
          works: {
            $map: { input: { $slice: ["$items", 3] }, in: { name: "$$this.name", slug: "$$this.slug", thumbnail: "$$this.thumbnail" } },
          },
        },
      },
      {
        $set: {
          rating: { $cond: ["$ratingCount", { $round: [{ $divide: ["$ratingSum", "$ratingCount"] }, 1] }, 0] },
        },
      },
      { $unset: "ratingSum" },
      { $sort: { totalSales: -1, name: 1, slug: 1 } },
      { $skip: skip },
      { $limit: limit },
    ])
    .toArray();
}

/** How many shops the home page has room for. */
export const PLACES = { auto: 4, manual: 8 };

const bestCreators = () => creators({ selling: true, limit: PLACES.auto });

/** Shops by their address, in the order you ask for them. Closed ones are left out. */
async function inOrder(slugs: string[], selling?: boolean) {
  if (!slugs.length) return [];
  const found = await creators({ match: { "store.slug": { $in: slugs } }, selling, limit: slugs.length });
  return slugs.flatMap((slug) => found.find((store) => store.slug === slug) ?? []);
}

/** For the home page. Picked shops that closed, or have nothing on sale, are skipped. Without any left, the best sellers come back. */
export async function featuredCreators() {
  const choice = await settings.findOne({ _id: "creators" });
  const picked = choice?.mode === "manual" ? await inOrder(choice.slugs, true) : [];
  return picked.length ? picked : bestCreators();
}

/** Three other shops to walk on to: the featured ones first, then the best sellers. */
export async function neighbours(slug: string) {
  const [featured, best] = await Promise.all([featuredCreators(), bestCreators()]);
  const others = [...featured, ...best].filter((store, index, all) => store.slug !== slug && all.findIndex((other) => other.slug === store.slug) === index);
  return others.slice(0, 3);
}

export const choiceSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("auto") }),
  z.object({
    mode: z.literal("manual"),
    slugs: z
      .array(z.string().trim().min(1).max(80))
      .min(1, "Pick at least one creator")
      .max(PLACES.manual, `There's room for ${PLACES.manual} creators`)
      .refine((slugs) => new Set(slugs).size === slugs.length, "Every creator can be there once"),
  }),
]);

/** For the admin page: what is set, who is picked, and who would be there automatically. */
export async function creatorChoice() {
  const choice = await settings.findOne({ _id: "creators" });
  const [picked, best] = await Promise.all([inOrder(choice?.slugs ?? []), bestCreators()]);
  return {
    mode: choice?.mode ?? "auto",
    picked,
    best,
    places: PLACES.manual,
    changedBy: choice?.changedBy ?? null,
    changedAt: choice?.changedAt ?? null,
  };
}

export async function chooseCreators(admin: UserDoc, input: z.infer<typeof choiceSchema>) {
  if (input.mode === "manual") {
    const known = await users.countDocuments({ ...open, "store.slug": { $in: input.slugs } });
    if (known !== input.slugs.length) throw conflict("One of these shops is closed. Refresh the page and pick again.");
  }
  const change: Partial<CreatorChoice> = { ...input, changedBy: admin.name, changedAt: new Date() };
  await settings.updateOne({ _id: "creators" }, { $set: change, ...(input.mode === "auto" && { $setOnInsert: { slugs: [] } }) }, { upsert: true });
}

/** Every open shop, for the list an admin picks from. */
export async function openShops(query: ListQuery) {
  const match: Filter<UserDoc> = query.q ? { "store.name": contains(query.q) } : {};
  const [list, total] = await Promise.all([
    creators({ match, skip: (query.page - 1) * query.limit, limit: query.limit }),
    users.countDocuments({ ...match, ...open }),
  ]);
  return toPage(list, total, query);
}

export async function publicStore(slug: string) {
  const [[store], kinds] = await Promise.all([
    creators({ match: { "store.slug": slug }, limit: 1 }),
    products
      .aggregate([
        { $match: { sellerSlug: slug, ...onSale } },
        { $group: { _id: "$categorySlug", name: { $first: "$categoryName" }, count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $project: { _id: 0, slug: "$_id", name: 1, count: 1 } },
      ])
      .toArray(),
  ]);
  if (!store) throw notFound("Store");
  return { ...store, kinds };
}

/** What buyers wrote about everything this seller has on sale, and how many of them gave one star, two stars and so on. */
export async function storeReviews(slug: string, query: ListQuery) {
  const seller = await users.findOne({ "store.slug": slug, role: "seller", status: "active" }, { projection: { _id: 1 } });
  if (!seller) throw notFound("Store");
  const productIds = await products.distinct("_id", { sellerId: seller._id, ...onSale });
  const filter = { sellerId: seller._id, productId: { $in: productIds }, removed: false };
  const [page, counts] = await Promise.all([
    paginate(reviews, filter, newest, query, reviewView),
    reviews.aggregate<{ _id: number; count: number }>([{ $match: filter }, { $group: { _id: "$rating", count: { $sum: 1 } } }]).toArray(),
  ]);
  return { ...page, stars: [1, 2, 3, 4, 5].map((rating) => counts.find(({ _id }) => _id === rating)?.count ?? 0) };
}
