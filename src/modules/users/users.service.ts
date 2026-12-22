import type { ObjectId } from "mongodb";
import { z } from "zod";
import { orders, products, sessions, users } from "../../config/database.js";
import { conflict, notFound } from "../../lib/api-error.js";
import { moneyView } from "../../lib/money.js";
import type { UserDoc } from "../../types.js";
import { newStore } from "../sellers/sellers.service.js";

export const userAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("block") }),
  z.object({ action: z.literal("unblock") }),
  z.object({ action: z.literal("role"), role: z.enum(["buyer", "seller", "admin"]) }),
]);

export const profile = (user: UserDoc) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  image: user.image ?? null,
  phone: user.phone ?? "",
  bio: user.bio ?? "",
  role: user.role,
  status: user.status,
  createdAt: user.createdAt,
  application: user.sellerApplication ?? null,
  store: user.store ?? null,
  verification: user.verification ?? null,
});

export async function changeUser(admin: UserDoc, id: ObjectId, input: z.infer<typeof userAction>) {
  const target = await users.findOne({ _id: id });
  if (!target) throw notFound("User");

  const losesAdmin = input.action === "block" || (input.action === "role" && input.role !== "admin");
  if (target.role === "admin" && target.status === "active" && losesAdmin) {
    if (target._id.equals(admin._id)) throw conflict("You can't block or demote yourself. Ask another admin.");
    const others = await users.countDocuments({ role: "admin", status: "active", _id: { $ne: id } });
    if (!others) throw conflict("This is the only active admin, so it can't be changed.");
  }

  const updatedAt = new Date();
  if (input.action === "role") {
    const store = input.role === "seller" && !target.store ? await newStore(target.name, "An independent creator on Martique.") : null;
    await users.updateOne({ _id: id }, { $set: { role: input.role, updatedAt, ...(store && { store }) } });
  } else {
    await users.updateOne({ _id: id }, { $set: { status: input.action === "block" ? "blocked" : "active", updatedAt } });
  }
  // A blocked user is logged out everywhere. Their current token is refused too, because status is read on every request.
  if (input.action === "block") await sessions.deleteMany({ userId: id });

  const now = await users.findOne({ _id: id });
  const selling = now?.role === "seller" && now.status === "active";
  await products.updateMany({ sellerId: id }, selling ? { $unset: { hidden: "" } } : { $set: { hidden: true } });
}

export async function userDetails(id: ObjectId) {
  const user = await users.findOne({ _id: id });
  if (!user) throw notFound("User");
  const [spent, productCount] = await Promise.all([
    orders
      .aggregate<{ count: number; total: number }>([
        { $match: { "buyer.id": id, paymentStatus: "paid" } },
        { $group: { _id: null, count: { $sum: 1 }, total: { $sum: "$totalUsd" } } },
      ])
      .toArray(),
    products.countDocuments({ sellerId: id }),
  ]);
  return {
    ...profile(user),
    orders: spent[0]?.count ?? 0,
    spent: moneyView(spent[0]?.total ?? 0),
    products: productCount,
  };
}
