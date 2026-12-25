import { ObjectId, type Filter, type Sort } from "mongodb";
import { products, settings } from "../../config/database.js";
import { deleteFile, inspectUpload } from "../../integrations/blob.js";
import { badRequest, conflict, notFound } from "../../lib/api-error.js";
import { slugify } from "../../lib/ids.js";
import { contains, paginate } from "../../lib/list.js";
import type { Decision } from "../../lib/moderation.js";
import { currencyFor, filterToUsd } from "../../lib/money.js";
import type { ProductDoc, Region, UserDoc } from "../../types.js";
import { activeCategory } from "../categories/categories.service.js";
import { choiceSchema, choiceView, chosen, inOrder, saveChoice, type ChoiceInput } from "../home/choice.js";
import type { CreateProduct, ExploreQuery, UpdateProduct } from "./products.schema.js";
import { productCard, productForStaff } from "./products.views.js";

/** The only products the public ever sees. */
export const onSale: Filter<ProductDoc> = { status: "approved", hidden: { $ne: true } };

const SEARCHED = ["name", "shortDescription", "description", "tags", "software", "sellerName", "categoryName"] as const;

/** Every word must appear somewhere. "templates" also finds "template". */
export function searchFilter(text: string): Filter<ProductDoc> {
  const words = text.split(/\s+/).filter(Boolean).slice(0, 8);
  return {
    $and: words.map((word) => {
      const stem = word.length > 4 ? word.replace(/s$/i, "") : word;
      return { $or: SEARCHED.map((field) => ({ [field]: contains(stem) })) };
    }),
  };
}

// The ID settles ties, so no product is repeated or skipped between pages.
const SORTS: Record<ExploreQuery["sort"], Sort> = {
  newest: { createdAt: -1, _id: -1 },
  "price-asc": { finalUsd: 1, _id: 1 },
  "price-desc": { finalUsd: -1, _id: 1 },
  popular: { totalSales: -1, _id: 1 },
};

export function explore(query: ExploreQuery, region: Region) {
  const currency = currencyFor(region);
  const price = {
    ...(query.min !== undefined && { $gte: filterToUsd(query.min, currency, "min") }),
    ...(query.max !== undefined && { $lte: filterToUsd(query.max, currency, "max") }),
  };
  const filter: Filter<ProductDoc> = {
    ...onSale,
    ...(query.category && { categorySlug: query.category }),
    ...(query.seller && { sellerSlug: query.seller }),
    ...(query.type && { "file.type": query.type }),
    ...(query.rating && { ratingAvg: { $gte: query.rating } }),
    ...(Object.keys(price).length > 0 && { finalUsd: price }),
    ...(query.q && searchFilter(query.q)),
  };
  return paginate(products, filter, SORTS[query.sort], query, productCard);
}

export async function shelf(sort: Sort, limit: number, filter: Filter<ProductDoc> = {}) {
  const docs = await products.find({ ...onSale, ...filter }).sort(sort).limit(limit).toArray();
  return docs.map(productCard);
}

/** How many products the two belts of the home page carry. */
const BELTS = 6;
const bestRated = () => shelf({ ratingAvg: -1, ratingCount: -1, _id: 1 }, BELTS);
const bySlug = async (slugs: string[], filter: Filter<ProductDoc> = {}) => inOrder(slugs, await products.find({ ...filter, slug: { $in: slugs } }).toArray());

/** For the home page. Picked products that left the shop are skipped. */
export const featuredProducts = () => chosen("products", async (slugs) => (await bySlug(slugs, onSale)).map(productCard), bestRated);

export const featuredSchema = choiceSchema("product", BELTS);
/** An admin also sees picked products that aren't on sale now, like one that waits for a check after a change. */
export const productChoice = () =>
  choiceView("products", BELTS, async (slugs) => (await bySlug(slugs)).map((product) => ({ ...productCard(product), onSale: product.status === "approved" && !product.hidden })), bestRated);

export async function chooseProducts(admin: UserDoc, input: ChoiceInput) {
  if (input.mode === "manual") {
    const known = await products.countDocuments({ slug: { $in: input.slugs } });
    if (known !== input.slugs.length) throw conflict("One of these products is gone. Refresh the page and pick again.");
  }
  await saveChoice("products", admin, input);
}

async function freeSlug(name: string) {
  const slug = slugify(name);
  return (await products.findOne({ slug }, { projection: { _id: 1 } }))
    ? `${slug}-${crypto.randomUUID().slice(0, 6)}`
    : slug;
}

export async function createProduct(seller: UserDoc, input: CreateProduct) {
  if (!seller.store) throw conflict("Your store isn't ready yet. Please contact support.");
  const category = await activeCategory(input.categoryId);
  const file = await inspectUpload(seller._id.toString(), input.storageKey);
  const now = new Date();
  const doc: ProductDoc = {
    _id: new ObjectId(),
    name: input.name,
    slug: await freeSlug(input.name),
    shortDescription: input.shortDescription,
    description: input.description,
    sellerId: seller._id,
    sellerName: seller.store.name,
    sellerSlug: seller.store.slug,
    categoryId: category._id,
    categoryName: category.name,
    categorySlug: category.slug,
    object: category.object,
    tags: input.tags,
    software: input.software,
    priceUsd: input.priceUsd,
    discountUsd: input.discountUsd,
    finalUsd: input.discountUsd ?? input.priceUsd,
    thumbnail: input.thumbnail,
    previews: input.previews,
    ...(input.demoUrl && { demoUrl: input.demoUrl }),
    file,
    theme: { hue: input.hue ?? category.hue },
    status: "pending",
    totalSales: 0,
    ratingAvg: 0,
    ratingCount: 0,
    updates: [],
    createdAt: now,
    updatedAt: now,
  };
  await products.insertOne(doc);
  return productForStaff(doc);
}

export async function ownProduct(seller: UserDoc, id: ObjectId) {
  const product = await products.findOne({ _id: id, sellerId: seller._id });
  if (!product) throw notFound("Product");
  return product;
}

/** Changes a buyer would notice. These go back to an admin first. */
const REVIEWED = ["name", "categoryId", "shortDescription", "description", "thumbnail", "previews", "storageKey", "demoUrl"] as const;

export async function updateProduct(seller: UserDoc, id: ObjectId, input: UpdateProduct) {
  const product = await ownProduct(seller, id);
  const { categoryId, storageKey, hue, updateNote, version, ...plain } = input;

  const priceUsd = plain.priceUsd ?? product.priceUsd;
  const discountUsd = plain.discountUsd === undefined ? product.discountUsd : plain.discountUsd;
  if (discountUsd !== null && discountUsd >= priceUsd) {
    throw badRequest("The discount price must be lower than the regular price.");
  }

  const set: Partial<ProductDoc> = { ...plain, priceUsd, discountUsd, finalUsd: discountUsd ?? priceUsd, updatedAt: new Date() };
  if (hue != null) set.theme = { hue };
  if (categoryId && !categoryId.equals(product.categoryId)) {
    const category = await activeCategory(categoryId);
    Object.assign(set, {
      categoryId: category._id,
      categoryName: category.name,
      categorySlug: category.slug,
      object: category.object,
    });
  }
  const newFile = storageKey && storageKey !== product.file.storageKey;
  if (newFile) set.file = await inspectUpload(seller._id.toString(), storageKey);
  if (newFile || updateNote) {
    set.updates = [
      ...product.updates,
      {
        version: version || `1.${product.updates.length + 1}`,
        note: updateNote || "The product files were updated.",
        date: new Date(),
      },
    ];
  }

  const current: Record<string, unknown> = {
    ...product,
    categoryId: product.categoryId.toString(),
    storageKey: product.file.storageKey,
    demoUrl: product.demoUrl ?? "",
  };
  const sent: Record<string, unknown> = { ...input, ...(categoryId && { categoryId: categoryId.toString() }) };
  const needsReview = REVIEWED.some(
    (key) => sent[key] !== undefined && JSON.stringify(sent[key]) !== JSON.stringify(current[key]),
  );
  if (needsReview || product.status === "rejected" || product.status === "archived") set.status = "pending";

  await products.updateOne(
    { _id: id, sellerId: seller._id },
    { $set: set, ...(set.status === "pending" && { $unset: { rejectionReason: "" } }) },
  );
  if (newFile) await deleteFile(product.file.storageKey).catch(() => undefined);
  return productForStaff(await ownProduct(seller, id));
}

/** Sold products are archived, so buyers keep what they paid for. Unsold ones are really deleted. */
export async function removeProduct(product: ProductDoc): Promise<"archived" | "deleted"> {
  // One step: a sale that lands at the same moment can't be lost.
  const { deletedCount } = await products.deleteOne({ _id: product._id, totalSales: 0 });
  if (deletedCount) {
    await deleteFile(product.file.storageKey).catch(() => undefined);
    // Another product may get this address one day. It isn't picked because of that.
    await settings.updateOne({ _id: "products" }, { $pull: { slugs: product.slug } });
    return "deleted";
  }
  await archiveProduct(product._id);
  return "archived";
}

export const archiveProduct = (id: ObjectId) =>
  products.updateOne({ _id: id }, { $set: { status: "archived", updatedAt: new Date() } });

export async function decideProduct(id: ObjectId, input: Decision) {
  const approve = input.decision === "approve";
  const { matchedCount } = await products.updateOne(
    { _id: id, status: approve ? { $ne: "approved" } : { $in: ["pending", "approved"] } },
    approve
      ? { $set: { status: "approved" }, $unset: { rejectionReason: "" } }
      : { $set: { status: "rejected", rejectionReason: input.reason } },
  );
  if (!matchedCount) throw conflict("This product was already decided. Refresh the page.");
}
