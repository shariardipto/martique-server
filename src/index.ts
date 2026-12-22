import { createApp } from "./create-app.js";
import { env } from "./config/env.js";

const app = createApp();

// Vercel uses the default export. Everywhere else we open the port ourselves.
if (!process.env.VERCEL) {
  app.listen(env.PORT, () => console.info(`Martique API on http://localhost:${env.PORT}`));
}

export default app;
