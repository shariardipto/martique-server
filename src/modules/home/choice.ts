import { z } from "zod";
import { settings } from "../../config/database.js";
import type { HomeChoice, UserDoc } from "../../types.js";

/* "Featured products" and "Featured creators" on the home page: automatic, or picked by an admin. */

type Part = HomeChoice["_id"];
type Load<T> = (slugs: string[]) => Promise<T[]>;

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
  const choice = await settings.findOne({ _id: part });
  const picked = choice?.mode === "manual" && choice.slugs.length ? await load(choice.slugs) : [];
  return picked.length ? picked : best();
}

/** For the admin page: what is set, what is picked, and what would be there automatically. */
export async function choiceView<T>(part: Part, places: number, load: Load<T>, best: () => Promise<T[]>) {
  const choice = await settings.findOne({ _id: part });
  const [picked, automatic] = await Promise.all([choice?.slugs.length ? load(choice.slugs) : [], best()]);
  return {
    mode: choice?.mode ?? "auto",
    picked,
    best: automatic,
    places,
    changedBy: choice?.changedBy ?? null,
    changedAt: choice?.changedAt ?? null,
  };
}

/** Going back to automatic keeps the picked ones for the next time. */
export async function saveChoice(part: Part, admin: UserDoc, input: ChoiceInput) {
  const change: Partial<HomeChoice> = { ...input, changedBy: admin.name, changedAt: new Date() };
  await settings.updateOne({ _id: part }, { $set: change, ...(input.mode === "auto" && { $setOnInsert: { slugs: [] } }) }, { upsert: true });
}
