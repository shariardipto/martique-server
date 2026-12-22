// Vercel finds the API by looking for the file that imports Express.
import type { Express } from "express";
import { env } from "./config/env.js";
import { createApp } from "./create-app.js";

const app: Express = createApp();

// Vercel uses the default export. Everywhere else we open the port ourselves.
if (!process.env.VERCEL) {
  app.listen(env.PORT, () => console.info(`Martique API on http://localhost:${env.PORT}`));
}

export default app;
