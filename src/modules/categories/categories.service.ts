import { ObjectId } from "mongodb";
import { z } from "zod";
import { categories, products } from "../../config/database.js";
import { conflict, notFound } from "../../lib/api-error.js";
import { slugify } from "../../lib/ids.js";
import type { CategoryDoc } from "../../types.js";

export const OBJECTS = ["browser", "tiles", "brackets", "poster", "frame", "book", "slides"] as const;

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(40),
  description: z.string().trim().max(200).default(""),
  hue: z.number().int().min(0).max(359),
  object: z.enum(OBJECTS),
  active: z.boolean().default(true),
});

export async function listCategories(includeInactive = false) {
  const [docs, counts] = await Promise.all([
    categories.find(includeInactive ? {} : { active: true }).sort({ order: 1, name: 1 }).toArray(),
    products
      .aggregate<{ _id: ObjectId; count: number }>([
        { $match: { status: "approved", hidden: { $ne: true } } },
        { $group: { _id: "$categoryId", count: { $sum: 1 } } },
      ])
      .toArray(),
  ]);
  const count = new Map(counts.map((row) => [row._id.toString(), row.count]));
  return docs.map(({ _id, name, slug, description, hue, object, active }) => ({
    id: _id.toString(),
    name,
    slug,
    description,
    hue,
    object,
    active,
    productCount: count.get(_id.toString()) ?? 0,
  }));
}

export async function createCategory(input: z.infer<typeof categorySchema>) {
  const slug = slugify(input.name);
  if (await categories.findOne({ slug })) throw conflict("A category with this name already exists.");
  const order = await categories.countDocuments();
  const doc: CategoryDoc = { _id: new ObjectId(), ...input, slug, order, coupons: [], createdAt: new Date() };
  await categories.insertOne(doc);
  return { id: doc._id.toString() };
}

/** The slug never changes, so shared links keep working. */
export async function updateCategory(id: ObjectId, input: Partial<z.infer<typeof categorySchema>>) {
  const category = await categories.findOneAndUpdate({ _id: id }, { $set: input }, { returnDocument: "after" });
  if (!category) throw notFound("Category");
  if (input.name || input.object) {
    await products.updateMany({ categoryId: id }, { $set: { categoryName: category.name, object: category.object } });
  }
}

export async function activeCategory(id: ObjectId) {
  const category = await categories.findOne({ _id: id, active: true });
  if (!category) throw notFound("Category");
  return category;
}
