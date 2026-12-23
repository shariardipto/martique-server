import cors from "cors";
import express, { type Express, type RequestHandler } from "express";
import helmetImport, { type HelmetOptions } from "helmet";
import { openDatabase } from "./config/database.js";
import { env } from "./config/env.js";
import { errorHandler, unknownRoute } from "./middleware/errors.js";
import { stripeWebhook } from "./modules/payments/payments.routes.js";
import { api } from "./routes.js";

// Vercel type-checks helmet against its CommonJS typings, which hide the default export.
const helmet = helmetImport as unknown as (options?: Readonly<HelmetOptions>) => RequestHandler;

export function createApp(): Express {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      methods: ["GET", "POST", "PATCH", "DELETE"],
      allowedHeaders: ["Authorization", "Content-Type", "X-Region"],
      maxAge: 600,
    }),
  );
  app.use(async (_req, _res, next) => {
    await openDatabase();
    next();
  });
  app.post("/api/v1/payments/stripe/webhook", ...stripeWebhook);
  app.use(express.json({ limit: "200kb" }));

  app.get("/", (_req, res) => {
    res.json({ name: "Martique API", health: "/api/v1/health" });
  });

  app.use("/api/v1", api);
  app.use(unknownRoute);
  app.use(errorHandler);
  return app;
}
