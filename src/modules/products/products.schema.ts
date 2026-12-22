import { z } from "zod";
import { FILE_TYPES } from "../../integrations/blob.js";
import { objectId } from "../../lib/ids.js";
import { listQuery } from "../../lib/list.js";

const httpsUrl = z.url("Enter a full link, starting with https://").startsWith("https://", "The link must start with https://");
const words = (max: number) =>
  z
    .array(z.string().trim().min(1).max(30))
    .max(max)
    .transform((list) => [...new Set(list.map((word) => word.toLowerCase()))]);

/** Prices are whole US cents: 1900 means $19.00. */
const price = z.number().int("Enter a valid price").min(100, "The lowest price is $1").max(1_000_000, "The highest price is $10,000");

const fields = z.object({
  name: z.string().trim().min(4, "Use at least 4 characters").max(80, "Use 80 characters or fewer"),
  categoryId: objectId,
  shortDescription: z.string().trim().min(20, "Use at least 20 characters").max(160, "Use 160 characters or fewer"),
  description: z.string().trim().min(80, "Use at least 80 characters").max(5000, "Use 5,000 characters or fewer"),
  thumbnail: httpsUrl,
  previews: z.array(httpsUrl).min(1, "Add at least one preview image").max(6, "Add up to 6 preview images"),
  storageKey: z.string().min(1, "Upload the product file"),
  priceUsd: price,
  discountUsd: price.nullable().default(null),
  tags: words(10).refine((list) => list.length > 0, "Add at least one tag"),
  software: words(8).default([]),
  demoUrl: z.union([z.literal(""), httpsUrl]).optional(),
  hue: z.number().int().min(0).max(359).nullable().default(null),
});

const cheaper = (value: { priceUsd?: number; discountUsd?: number | null }) =>
  value.discountUsd == null || value.priceUsd == null || value.discountUsd < value.priceUsd;
const cheaperMessage = { message: "The discount price must be lower than the regular price", path: ["discountUsd"] };

export const createProductSchema = fields.refine(cheaper, cheaperMessage);
export const updateProductSchema = fields
  .extend({ updateNote: z.string().trim().min(5).max(300), version: z.string().trim().min(1).max(20) })
  .partial()
  .refine(cheaper, cheaperMessage);

export type CreateProduct = z.infer<typeof createProductSchema>;
export type UpdateProduct = z.infer<typeof updateProductSchema>;

const amount = z.coerce.number().min(0).max(10_000_000).optional().catch(undefined);

/** Everything the Explore page can ask for. A broken value is ignored instead of breaking the page. */
export const exploreQuery = listQuery.extend({
  category: z.string().max(60).optional().catch(undefined),
  seller: z.string().max(80).optional().catch(undefined),
  min: amount,
  max: amount,
  rating: z.coerce.number().min(1).max(5).optional().catch(undefined),
  type: z.string().toUpperCase().pipe(z.enum(FILE_TYPES)).optional().catch(undefined),
  sort: z.enum(["newest", "price-asc", "price-desc", "popular"]).catch("newest"),
});
export type ExploreQuery = z.infer<typeof exploreQuery>;

export const manageQuery = listQuery.extend({
  status: z.enum(["pending", "approved", "rejected", "archived"]).optional().catch(undefined),
});
