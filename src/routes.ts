import { Router } from "express";
import { db, openDatabase } from "./config/database.js";
import { ai } from "./modules/ai/ai.routes.js";
import { cart, recentlyViewed, shopState, wishlist } from "./modules/cart/cart.routes.js";
import { adminCategories, categoryRoutes } from "./modules/categories/categories.routes.js";
import { adminCoupons } from "./modules/categories/coupons.routes.js";
import { checkout } from "./modules/checkout/checkout.routes.js";
import { adminOrders, buyerOrders, downloads, sellerSales } from "./modules/orders/orders.routes.js";
import { adminPayments, paymentCallbacks } from "./modules/payments/payments.routes.js";
import { adminProducts, publicProducts, sellerProducts } from "./modules/products/products.routes.js";
import { adminReviews, buyerReviews, publicReviews, sellerReviews } from "./modules/reviews/reviews.routes.js";
import { adminApplications, adminVerifications, publicSellers, sellerStore } from "./modules/sellers/sellers.routes.js";
import { stats } from "./modules/stats/stats.routes.js";
import { uploads } from "./modules/uploads/uploads.routes.js";
import { adminUsers, me } from "./modules/users/users.routes.js";

export const api = Router();

api.use(async (_req, _res, next) => {
  await openDatabase();
  next();
});

api.get("/health", async (_req, res) => {
  await db.command({ ping: 1 });
  res.json({ data: { status: "ok" } });
});

// Everyone
api.use("/products", publicProducts);
api.use("/categories", categoryRoutes);
api.use("/sellers", publicSellers);
api.use("/reviews", publicReviews);
api.use("/payments", paymentCallbacks);
api.use("/ai", ai);

// Signed in
api.use("/me/shop", shopState);
api.use("/me/viewed", recentlyViewed);
api.use("/me", me);
api.use("/uploads", uploads);
api.use("/stats", stats);

// Buyers and sellers
api.use("/cart", cart);
api.use("/wishlist", wishlist);
api.use("/checkout", checkout);
api.use("/orders", buyerOrders);
api.use("/downloads", downloads);
api.use("/reviews", buyerReviews);

// Sellers
api.use("/seller/products", sellerProducts);
api.use("/seller/sales", sellerSales);
api.use("/seller/reviews", sellerReviews);
api.use("/seller", sellerStore);

// Admins
api.use("/admin/users", adminUsers);
api.use("/admin/applications", adminApplications);
api.use("/admin/verifications", adminVerifications);
api.use("/admin/products", adminProducts);
api.use("/admin/categories", adminCategories);
api.use("/admin/coupons", adminCoupons);
api.use("/admin/orders", adminOrders);
api.use("/admin/payments", adminPayments);
api.use("/admin/reviews", adminReviews);
