# Martique server

The API of Martique, a marketplace for digital products. It decides everything that matters: who may do what, what things cost, whether a payment is real, and who may download a file.

- **Live API:** https://martique-api.vercel.app/api/v1/health
- **Live site:** https://themartique.vercel.app
- **Website code:** https://github.com/shariardipto/martique

## Key features

- Login checks with Better Auth tokens, and roles read from the database on every request
- Search, filters, sorting and page numbers in one MongoDB query
- Stripe and SSLCommerz payments, opened and confirmed by the server
- Private product files with download links that work for one minute
- Dashboard numbers for buyers, sellers and admins from aggregation pipelines
- AI recommendations through OpenRouter, limited to products that are really on sale
- Coupons, wishlist, seller verification and product update notes, all inside six collections

## Built with

`express` 5, `typescript`, `mongodb`, `zod`, `jose`, `stripe`, `@vercel/blob`, `helmet`, `cors`, `express-rate-limit`, `dotenv`. Tests use `vitest` and `supertest`.

## How login is verified

Better Auth runs on the website, and this API never sees a password. It checks a signed token instead.

```
Browser ── session cookie ──▶ Website (Better Auth)
Browser ◀── token, valid for 15 minutes ── Website
Browser ── Authorization: Bearer <token> ──▶ API
API ── asks once for the public keys ──▶ Website /api/auth/jwks
API ── reads the user's role and status ──▶ MongoDB
```

1. Better Auth signs a token with a private EdDSA key that never leaves the website.
2. `verifyToken` checks the signature against the public keys, and also the issuer, the audience and the expiry time.
3. The only thing taken from the token is the user ID. The user is then read from MongoDB, so **role and status are always current**. A role written into a token, a request or a form is ignored.
4. `verifyBuyer`, `verifySeller` and `verifyAdmin` build on `verifyToken`. Every query for private data also filters by the owner's ID.

| Situation | Answer |
| --- | --- |
| No token, or an invalid or expired one | `401` |
| The wrong role, or a blocked account | `403` |
| Something that belongs to someone else | `404` |

The code is in `src/middleware/auth.ts`, and `tests/access.test.ts` covers each case.

## How a payment is verified

1. The browser sends product IDs. The server reads the prices, applies the coupon and creates the order.
2. The buyer pays on the page of Stripe or SSLCommerz.
3. When the buyer returns, or a webhook arrives, the server asks the payment company directly.
4. The order is marked as paid only if the state, the amount and the currency all match.
5. That step runs in one transaction and takes effect once, even if several messages arrive together.

No route lets anyone, including an admin, mark an order as paid.

## Database

| Collection | Also holds |
| --- | --- |
| `users` | Cart, wishlist, seller application, store, verification and place among the featured creators |
| `categories` | Colour, 3D object and coupons |
| `products` | Private storage key, version history, rating, sales totals and place among the featured products |
| `orders` | A copy of each item with price, 10% commission and 90% earnings |
| `payments` | Gateway result. Never card details |
| `reviews` | One per buyer and product, enforced by a unique index |

Better Auth adds `session`, `account`, `verification` and `jwks`. All indexes are in `src/config/indexes.ts`.

## Run it on your computer

You need Node.js 24 and a MongoDB database that supports transactions, such as MongoDB Atlas.

```bash
git clone https://github.com/shariardipto/martique-server.git
cd martique-server
npm install
cp .env.example .env
npm run db:setup
npm run db:seed
npm run dev
```

`db:setup` creates the indexes. `db:seed` creates the admin account from `.env` and a sample shop. `npm run db:seed -- --clear` removes the sample shop again.

| Name | What it is |
| --- | --- |
| `CLIENT_ORIGIN`, `SERVER_URL` | Address of the website and of this API |
| `MONGODB_URI`, `MONGODB_DB_NAME` | The database |
| `USD_BDT_RATE` | Taka for one US dollar |
| `BLOB_READ_WRITE_TOKEN` | Private file storage (Vercel Blob) |
| `IMGBB_API_KEY` | Profile photos and product pictures |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe |
| `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_SANDBOX` | SSLCommerz |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | AI recommendations |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DEMO_PASSWORD` | Used only by the two database scripts |

The API starts without the payment, storage or AI keys. The feature that needs a missing key answers with a clear message.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the API at http://localhost:5000 |
| `npm test` | Runs all tests in temporary databases that are removed afterwards |
| `npm run typecheck` | Checks the types |
| `npm run lint` | Checks the code style |

## Main routes

All paths start with `/api/v1`. Lists answer with `data` and `meta` (`total`, `page`, `totalPages`, `pageSize`).

| Who | Routes |
| --- | --- |
| Everyone | `/products`, `/products/:slug`, `/categories`, `/sellers/:slug`, `/reviews/latest`, `/ai/recommend` |
| Signed in | `/me`, `/uploads/image` |
| Buyers | `/cart`, `/wishlist`, `/checkout`, `/orders`, `/downloads`, `/reviews`, `/stats/buyer` |
| Sellers | `/seller/products`, `/seller/sales`, `/seller/reviews`, `/seller/store`, `/ai/listing`, `/stats/seller` |
| Admins | `/admin/users`, `/admin/applications`, `/admin/verifications`, `/admin/creators`, `/admin/products`, `/admin/orders`, `/admin/payments`, `/admin/reviews`, `/admin/categories`, `/admin/coupons`, `/stats/admin` |
