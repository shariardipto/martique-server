<div align="center">

# Martique server

**The API behind [Martique](https://themartique.vercel.app), a marketplace for digital products.**

It decides everything that matters: who may do what, what things cost,<br>
whether a payment is real, and who may download a file.

[**Live API**](https://martique-api.vercel.app/api/v1/health) · [Live site](https://themartique.vercel.app) · [Website repository](https://github.com/shariardipto/martique)

![Node.js 24](https://img.shields.io/badge/Node.js-24-2e2c2f?logo=nodedotjs)
![Express 5](https://img.shields.io/badge/Express-5-2e2c2f?logo=express)
![TypeScript 6](https://img.shields.io/badge/TypeScript-6-2e2c2f?logo=typescript)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-2e2c2f?logo=mongodb)
![Stripe](https://img.shields.io/badge/Stripe-test_mode-2e2c2f?logo=stripe)
![52 tests](https://img.shields.io/badge/tests-52-2e2c2f?logo=vitest)

<img src=".github/screenshots/api.webp" alt="Two requests to the live API: a product list that answers with data and page numbers, and the cart, which answers 401 without a login" width="100%">

</div>

## Contents

- [Key features](#key-features)
- [Screenshots](#screenshots)
- [Packages](#packages)
- [How it fits together](#how-it-fits-together)
- [How login is verified](#how-login-is-verified)
- [How a payment is verified](#how-a-payment-is-verified)
- [Database](#database)
- [Run it on your computer](#run-it-on-your-computer)
- [Tests](#tests)
- [Routes](#routes)
- [Project structure](#project-structure)

## Key features

- **Access:** Better Auth tokens are checked on every request, and the role is always read from the database
- **Payments:** Stripe and SSLCommerz, opened and confirmed by the server. Prices never come from the browser
- **Files:** private product files, checked on arrival, with download links that work for one minute
- **Search:** words, filters, sorting and page numbers in one MongoDB query
- **Dashboards:** numbers for buyers, sellers and admins, counted with aggregation pipelines
- **AI:** recommendations limited to products that are really on sale, and help with product texts for sellers
- **Shop tools:** coupons, wishlist, seller verification, product update notes and featured picks

## Screenshots

What the API makes possible on the website. The products are real open work, and the people, orders and reviews are sample data.

<table>
  <tr>
    <td width="50%"><img src=".github/screenshots/receipt.webp" alt="An order page with downloads, the steps ordered, paid and checked, and a receipt with the transaction number"><br><b>An order</b> that counts as paid only after the payment company confirms it</td>
    <td width="50%"><img src=".github/screenshots/admin-charts.webp" alt="Admin charts of monthly revenue, monthly sales, new users and products by category"><br><b>Admin charts</b>, counted from confirmed payments</td>
  </tr>
</table>

## Packages

| Purpose | Packages |
| --- | --- |
| Server | `express` 5, `typescript`, `zod`, `dotenv` |
| Database | `mongodb` (the official driver) |
| Security | `jose`, `helmet`, `cors`, `express-rate-limit` |
| Payments | `stripe`, and the SSLCommerz API over `fetch` |
| Files and hosting | `@vercel/blob`, `@vercel/functions` |
| Development | `tsx`, `vitest`, `supertest`, `eslint` |

## How it fits together

```mermaid
flowchart LR
    browser["Visitor's browser"]
    web["Website<br/>Next.js, Better Auth"]
    subgraph api ["API (this repository)"]
        direction TB
        guard["Token, role and rate limit"]
        modules["Modules: products, checkout,<br/>orders, reviews, stats …"]
        guard --> modules
    end
    db[("MongoDB")]
    pay["Stripe<br/>SSLCommerz"]
    blob["Vercel Blob<br/>private files"]
    img["imgbb<br/>public pictures"]
    ai["OpenRouter<br/>AI model"]

    browser -- "Bearer token" --> guard
    web -- "public lists" --> guard
    modules --> db
    modules --> pay
    modules --> blob
    modules --> img
    modules --> ai

    %% An empty corner, so GitHub's zoom buttons cover nothing
    modules ~~~ corner
    corner["&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;<br/>&nbsp;"]:::free
    classDef free fill:none,stroke:none
```

## How login is verified

Better Auth runs on the website, and this API never sees a password. It checks a signed token instead.

```mermaid
%%{init: {"sequence": {"diagramMarginY": 40, "bottomMarginAdj": 80}}}%%
sequenceDiagram
    autonumber
    participant B as Browser
    participant W as Website (Better Auth)
    participant A as API
    participant D as MongoDB
    B->>W: Session cookie
    W-->>B: Signed token, valid for 15 minutes
    B->>A: Request with Authorization: Bearer token
    A->>W: Public keys, kept for 10 minutes
    A->>A: Check signature, issuer, audience, expiry
    A->>D: Read this user's role and status
    A-->>B: Data, or 401 / 403 / 404
```

1. Better Auth signs a token with a private EdDSA key that never leaves the website.
2. `verifyToken` checks the signature against the public keys, and also the issuer, the audience and the expiry time.
3. Only the user ID is taken from the token. The user is then read from MongoDB, so **role and status are always current**. A role written into a token, a request or a form is ignored.
4. `verifyBuyer`, `verifySeller` and `verifyAdmin` build on `verifyToken`. Every query for private data also filters by the owner's ID.

| Situation | Answer |
| --- | --- |
| No token, or an invalid or expired one | `401` |
| The wrong role, or a blocked account | `403` |
| Something that belongs to someone else | `404` |

The code is in [`src/middleware/auth.ts`](src/middleware/auth.ts), and [`tests/access.test.ts`](tests/access.test.ts) covers each case.

## How a payment is verified

```mermaid
%%{init: {"sequence": {"diagramMarginY": 40, "bottomMarginAdj": 80}}}%%
sequenceDiagram
    autonumber
    participant B as Buyer
    participant A as API
    participant G as Stripe or SSLCommerz
    participant D as MongoDB
    B->>A: Product IDs and a coupon
    A->>D: Read prices, save an unpaid order
    A->>G: Open a payment for that amount
    A-->>B: Address of the payment page
    B->>G: Pays there
    G-->>A: Buyer returns, or a webhook arrives
    A->>G: What really happened to this payment?
    G-->>A: State, amount, currency
    A->>D: All three match: mark as paid, once
    A-->>B: Success page, downloads open
```

- The order is marked as paid only if the state, the amount and the currency all match.
- That step runs in one transaction and takes effect once, even if several messages arrive together.
- No route lets anyone, including an admin, mark an order as paid. An admin can only ask the payment company again.
- Visitors in Bangladesh pay in taka through SSLCommerz. Everyone else pays in US dollars through Stripe.

The code is in [`src/modules/payments/payments.service.ts`](src/modules/payments/payments.service.ts).

## Database

Six collections hold the whole marketplace.

```mermaid
erDiagram
    users ||--o{ products : "sells"
    categories ||--o{ products : "groups"
    users ||--o{ orders : "places"
    orders }o--|{ products : "contains"
    orders ||--|| payments : "is paid by"
    users ||--o{ reviews : "writes"
    products ||--o{ reviews : "receives"
```

| Collection | Also holds |
| --- | --- |
| `users` | Cart, wishlist, seller application, store, verification and place among the featured creators |
| `categories` | Colour, drawing and coupons |
| `products` | Private storage key, version history, rating, sales totals and place among the featured products |
| `orders` | A copy of each item with its price, 10% commission and 90% earnings |
| `payments` | The payment company's answer. Never card details |
| `reviews` | One per buyer and product, enforced by a unique index |

Better Auth adds `session`, `account`, `verification` and `jwks`. All indexes are in [`src/config/indexes.ts`](src/config/indexes.ts).

## Run it on your computer

You need [Node.js](https://nodejs.org) 24 and a MongoDB database that supports transactions, such as MongoDB Atlas.

```bash
git clone https://github.com/shariardipto/martique-server.git
cd martique-server
npm install
cp .env.example .env
```

Fill in `.env`, then prepare the database and start the API at http://localhost:5000:

```bash
npm run db:setup
npm run db:seed
npm run dev
```

`db:setup` creates the indexes. `db:seed` creates the admin account from `.env` and a demo shop, so it needs the storage key too. The first run downloads about 200 MB. `npm run db:seed -- --clear` removes the demo shop again.

### What's in the demo shop

The products are real, openly licensed work, downloaded from where their authors publish them: website templates, dashboards, code and e-books under the MIT licence, and museum art and drawings under CC0. Each listing names the author, the licence and the free original. The shops, buyers, orders and reviews are made up. The full list is in [`demo-products.ts`](src/scripts/demo-products.ts).

| Name | Needed for | What it is |
| --- | --- | --- |
| `MONGODB_URI`, `MONGODB_DB_NAME` | Starting | The database |
| `CLIENT_ORIGIN`, `SERVER_URL`, `PORT` | Starting | Address of the website and of this API. The defaults fit your own computer |
| `USD_BDT_RATE` | Prices | Taka for one US dollar |
| `BLOB_READ_WRITE_TOKEN` | Product files | Private file storage (Vercel Blob) |
| `IMGBB_API_KEY` | Pictures | Profile photos and product pictures |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Payments in dollars | Stripe |
| `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_SANDBOX` | Payments in taka | SSLCommerz |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | AI answers | OpenRouter |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DEMO_PASSWORD` | `db:seed` only | The admin account, and the password of the sample accounts |

The API starts without the payment, storage or AI keys. A feature that needs a missing key answers with a clear message. `.env` is never committed.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the API and restarts it after every change |
| `npm run build`, then `npm start` | Builds and runs the production version |
| `npm test` | Runs all tests |
| `npm run typecheck` | Checks the types |
| `npm run lint` | Checks the code style |

## Tests

The 52 tests use real MongoDB databases that are created for the run and removed afterwards. They never reach a payment company, the file storage or the AI.

<img src=".github/screenshots/tests.webp" alt="The result of npm test: 7 test files and 52 tests passed, listed by name" width="100%">

## Routes

All paths start with `/api/v1`.

| Who | Routes |
| --- | --- |
| Everyone | `GET /products`, `/products/featured`, `/products/trending`, `/products/recent`, `/products/:slug`<br>`GET /categories`, `/sellers/featured`, `/sellers/:slug`, `/reviews/latest`<br>`POST /ai/recommend` |
| Signed in | `GET /me`, `POST /me/seller-application`, `POST /uploads/image` |
| Buyers and sellers | `/cart`, `/wishlist`, `/orders`, `/downloads`, `/reviews`<br>`POST /checkout/quote`, `POST /checkout`, `GET /stats/buyer` |
| Sellers | `/seller/products`, `/seller/sales`, `/seller/reviews`, `/seller/store`, `/seller/verification`<br>`POST /uploads/product-file`, `POST /ai/listing`, `GET /stats/seller` |
| Admins | `/admin/users`, `/admin/applications`, `/admin/verifications`, `/admin/products`, `/admin/creators`, `/admin/categories`, `/admin/coupons`, `/admin/orders`, `/admin/payments`, `/admin/reviews`<br>`GET /stats/admin` |
| Payment companies | `POST /payments/stripe/webhook`, `POST /payments/sslcommerz/ipn` |

**Lists** accept `q`, `page`, `limit` and their own filters, and answer with the page they belong to:

```json
{ "data": [], "meta": { "total": 25, "page": 1, "totalPages": 3, "pageSize": 12 } }
```

**Errors** always have the same shape. A form error also names the fields:

```json
{
  "error": {
    "code": "INVALID_INPUT",
    "message": "Enter the product name first",
    "fields": { "name": "Enter the product name first" }
  }
}
```

**Limits** apply to costly requests, for example 12 AI requests or 15 checkouts per person in ten minutes. Above that, the API answers `429`.

**Prices** are whole cents or poisha, so `1600` in dollars means $16.00.

## Project structure

```
src/
├── index.ts         Starts the API
├── create-app.ts    Security headers, CORS, errors
├── routes.ts        Every path in one place
├── config/          Settings, database connection, indexes
├── middleware/      Login and roles, rate limits, error answers
├── modules/         One folder per topic: products, checkout, payments, orders …
├── integrations/    Stripe, SSLCommerz, Vercel Blob, imgbb, OpenRouter
├── lib/             Money, lists, IDs and region
└── scripts/         Database setup and demo shop
tests/               52 tests, grouped by topic
```

The API is hosted on Vercel. Every push to `main` publishes a new version.
