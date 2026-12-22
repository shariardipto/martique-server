import { z } from "zod";

export const reason = z
  .string()
  .trim()
  .min(10, "Give a reason of at least 10 characters")
  .max(500, "Use 500 characters or fewer");

/** Every admin decision on sellers, products and badges has this shape. A rejection always needs a reason. */
export const decisionSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("approve") }),
  z.object({ decision: z.literal("reject"), reason }),
]);
export type Decision = z.infer<typeof decisionSchema>;
