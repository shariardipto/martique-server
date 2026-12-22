import type { Collection, Document, Filter, Sort } from "mongodb";
import { z } from "zod";

/** Shared by every list endpoint. Extend it with the filters a page needs. */
export const listQuery = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
  limit: z.coerce.number().int().min(1).max(48).catch(12),
});
export type ListQuery = z.infer<typeof listQuery>;

export interface Page<T> {
  data: T[];
  meta: { total: number; page: number; totalPages: number; pageSize: number };
}

export function toPage<T>(data: T[], total: number, { page, limit }: ListQuery): Page<T> {
  return { data, meta: { total, page, totalPages: Math.max(1, Math.ceil(total / limit)), pageSize: limit } };
}

/** Finds one page of a collection and its totals. */
export async function paginate<T extends Document, R>(
  collection: Collection<T>,
  filter: Filter<T>,
  sort: Sort,
  query: ListQuery,
  view: (doc: T) => R,
): Promise<Page<R>> {
  const [docs, total] = await Promise.all([
    collection
      .find(filter)
      .sort(sort)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    collection.countDocuments(filter),
  ]);
  return toPage(docs.map((doc) => view(doc as T)), total, query);
}

/** Case-insensitive "contains" search. Escaped, so typed symbols can't become a pattern. */
export const contains = (text: string) => ({
  $regex: text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  $options: "i",
});
