import { z } from "zod";
import { db, inTransaction } from "../../config/database.js";
import type { Featured, UserDoc } from "../../types.js";

/*
 * "Featured products" and "Featured creators" on the home page: automatic, or picked by an admin.
 * A pick is a note on the product or the shop's owner itself, so it needs no collection of its own.
 */

interface Pickable {
  slug?: string;
  store?: { slug: string };
  featured?: Featured;
}
const parts = {
  products: { docs: db.collection<Pickable>("products"), address: "slug" },
  creators: { docs: db.collection<Pickable>("users"), address: "store.slug" },
} as const;
type Part = keyof typeof parts;
type Load<T> = (slugs: string[]) => Promise<T[]>;

const anyPick = { "featured.place": { $exists: true } };

/** The picked ones, in the order of the home page. All notes of one part are written together, so the first one speaks for all. */
async function readChoice(part: Part) {
  const { docs, address } = parts[part];
  const list = await docs.find(anyPick, { projection: { [address]: 1, featured: 1 } }).sort({ "featured.place": 1 }).toArray();
  return { slugs: list.flatMap((doc) => doc.store?.slug ?? doc.slug ?? []), note: list[0]?.featured };
}

export const choiceSchema = (one: string, places: number) =>
  z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("auto") }),
    z.object({
      mode: z.literal("manual"),
      slugs: z
        .array(z.string().trim().min(1).max(120))
        .min(1, `Pick at least one ${one}`)
        .max(places, `There's room for ${places} ${one}s`)
        .refine((slugs) => new Set(slugs).size === slugs.length, `Every ${one} can be there once`),
    }),
  ]);
export type ChoiceInput = z.infer<ReturnType<typeof choiceSchema>>;

/** What the database found, in the order you asked for it. */
export const inOrder = <T extends { slug: string }>(slugs: string[], found: T[]) => slugs.flatMap((slug) => found.find((item) => item.slug === slug) ?? []);

/** What visitors see. `load` leaves out what can't be shown right now. Without any left, the automatic ones come back. */
export async function chosen<T>(part: Part, load: Load<T>, best: () => Promise<T[]>) {
  const { slugs, note } = await readChoice(part);
  const picked = note?.on ? await load(slugs) : [];
  return picked.length ? picked : best();
}

/** For the admin page: what is set, what is picked, and what would be there automatically. */
export async function choiceView<T>(part: Part, places: number, load: Load<T>, best: () => Promise<T[]>) {
  const { slugs, note } = await readChoice(part);
  const [picked, automatic] = await Promise.all([slugs.length ? load(slugs) : [], best()]);
  return {
    mode: note?.on ? "manual" : "auto",
    picked,
    best: automatic,
    places,
    changedBy: note?.by ?? null,
    changedAt: note?.at ?? null,
  };
}

/** Going back to automatic keeps the picked ones for the next time. */
export async function saveChoice(part: Part, admin: UserDoc, input: ChoiceInput) {
  const { docs, address } = parts[part];
  const by = admin.name;
  const at = new Date();
  if (input.mode === "auto") {
    await docs.updateMany(anyPick, { $set: { "featured.on": false, "featured.by": by, "featured.at": at } });
    return;
  }
  // All or nothing: visitors never see half of the old row and half of the new one.
  await inTransaction((session) =>
    docs.bulkWrite(
      [
        { updateMany: { filter: { ...anyPick, [address]: { $nin: input.slugs } }, update: { $unset: { featured: "" } } } },
        ...input.slugs.map((slug, place) => ({
          updateOne: { filter: { [address]: slug }, update: { $set: { featured: { place, on: true, by, at } } } },
        })),
      ],
      { session },
    ),
  );
}
