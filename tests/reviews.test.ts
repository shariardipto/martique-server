import { beforeAll, expect, it } from "vitest";
import { users } from "../src/config/database.js";
import type { ProductDoc, UserDoc } from "../src/types.js";
import { buy, call, makeCategory, makeProduct, makeUser, start } from "./helpers.js";

let seller: UserDoc, buyer: UserDoc, product: ProductDoc;
const lists = () => [`/reviews/product/${product._id}`, "/reviews/latest", `/sellers/${seller.store!.slug}/reviews`];
const pictures = async () => Promise.all(lists().map(async (path) => (await call("get", path)).body.data[0].buyer.image));

beforeAll(async () => {
  await start();
  [seller, buyer] = await Promise.all([makeUser("seller"), makeUser("buyer", { image: "/avatars/cat.svg" })]);
  product = await makeProduct(seller, await makeCategory("Graphics"));
  await buy(buyer, product);
  const { status } = await call("post", "/reviews", buyer, { productId: product._id.toString(), rating: 5, comment: "Does what it says, and looks good." });
  expect(status).toBe(201);
});

it("shows the picture that a buyer has now, not the one from the day of the review", async () => {
  expect(await pictures()).toEqual(lists().map(() => "/avatars/cat.svg"));
  await users.updateOne({ _id: buyer._id }, { $set: { image: "/avatars/frog.svg" } });
  expect(await pictures()).toEqual(lists().map(() => "/avatars/frog.svg"));
  await users.updateOne({ _id: buyer._id }, { $set: { image: null } });
  expect(await pictures()).toEqual(lists().map(() => null));
});

it("keeps the old picture when the account is gone", async () => {
  await users.deleteOne({ _id: buyer._id });
  expect(await pictures()).toEqual(lists().map(() => "/avatars/cat.svg"));
});
