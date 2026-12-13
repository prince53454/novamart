# NOVAMART

<div align="center"><img src="https://raw.githubusercontent.com/coding418/matrix-code-rain/main/img/title-sequence.gif" alt="Matrix" width="100%" /></div>

Live demo: https://novamart-ui3n.onrender.com

A multi-category e-commerce store: React client, Express API, MongoDB with Mongoose.

## What is here

- `client/` — React 18 + Vite + Tailwind CSS + React Router + Context API
- `server/` — Express + Mongoose + JWT (HttpOnly cookies) + bcrypt + Razorpay
- `client/public/images/` — 30 generated photographs, documented in `ASSETS.md`

## Run it

One-time install and seed from this folder:

```bash
npm run install:all
npm run seed
```

Then start each part in its own terminal:

```bash
npm run api    # http://127.0.0.1:4000
npm run web    # http://127.0.0.1:5173
```

Checks: `npm run check` parses every server file, then builds the client.
Smoke test (API must run): `bash scripts/smoke-auth.sh`.

### Manual steps

```bash
# 1. API (http://127.0.0.1:4000)
cd server
npm install
cp .env.example .env      # first run only
npm run seed              # first run only: catalog + demo accounts
npm run dev

# 2. Client (http://127.0.0.1:5173)
cd client
npm install
npm run dev
```

Open http://127.0.0.1:5173

### Database

The API uses MongoDB in this order:

1. `MONGODB_URI` from `server/.env`, if set.
2. A MongoDB server on `127.0.0.1:27017`.
3. An embedded MongoDB (`mongodb-memory-server`) that keeps data in `server/.data/mongo`.

The embedded server downloads the `mongod` binary once, so the first start takes a few minutes.

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Customer | customer@novamart.example | Customer@12345 |
| Admin | admin@novamart.example | Admin@12345 |

The admin panel is at `/admin`. The customer demo account has six sample orders.

### Coupons

`WELCOME10` (10%, max ₹500), `NOVA500` (flat ₹500 above ₹3,000), `FESTIVE15` (15%, max ₹1,500 above ₹5,000).

### Payments

- **Without Razorpay keys:** checkout runs in demo mode. A confirmation dialog completes a test payment and the order is marked paid. No money moves.
- **With test keys:** set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `server/.env`. The client loads Razorpay Checkout and the server verifies the signature with HMAC before it marks the order paid.

Cash on delivery works up to ₹20,000.

### Email and uploads

- No SMTP settings: emails (verification, reset, order) are printed to the API console. Password reset links also appear in the API response in development.
- No Cloudinary settings: admin image uploads go to `uploads/` and are served from `/uploads`.

## API overview

| Area | Endpoints |
| --- | --- |
| Auth | `POST /api/auth/register`, `/login`, `/logout`, `/refresh`, `/forgot-password`, `/reset-password/:token`, `GET /verify-email/:token`, `/me` |
| Catalog | `GET /api/products`, `/products/facets`, `/products/suggest`, `/products/slug/:slug`, `POST /products/:slug/reviews`, `/categories`, `/brands`, `/banners`, `/reviews` |
| Cart and wishlist | `GET/POST/PATCH/DELETE /api/cart`, `POST /api/cart/merge`, `GET/POST/DELETE /api/wishlist`, `POST /api/wishlist/move-all-to-cart` |
| Orders | `POST /api/orders/quote`, `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel`, `POST /api/orders/:id/return` |
| Payments | `GET /api/payments/config`, `POST /api/payments/razorpay/create/:orderId`, `POST /api/payments/razorpay/verify`, `POST /api/payments/cod/confirm/:orderId` |
| Utility | `POST /api/check-pin`, `POST /api/coupons/validate`, `POST /api/newsletter`, `POST /api/contact`, `GET /api/health` |
| Account | `PATCH /api/account/profile`, `/password`, `POST/PATCH/DELETE /api/account/addresses`, `GET /api/account/summary` |
| Admin | `/api/admin/stats`, `/products`, `/orders`, `/customers`, `/reviews`, `/coupons`, `/categories`, `/brands`, `/banners`, `/inventory`, `/analytics`, `/settings`, `POST /uploads` |

## Security notes

- Passwords: bcrypt, cost 12.
- Sessions: short-lived access JWT and a 7-day refresh JWT, both HttpOnly and SameSite=Lax.
- CSRF: double-submit token (`nm_csrf` cookie plus `x-csrf-token` header) on every non-GET request.
- Rate limits: 240 requests a minute per IP, 30 auth attempts per 15 minutes, 10 contact messages an hour.
- Login lockout: 5 failed attempts lock the account for 15 minutes.
- Order totals are always recalculated on the server from database prices. The client cannot set prices, tax, shipping or discounts.
- Role checks on every admin route.
- Stock is checked and decremented inside the order creation step.

## Known limits

- Product galleries show one photograph per product, not extra angles.
- Reviews in the seed are sample text and carry no "verified purchase" label.
- Notifications and some settings toggles are stored in the browser only.
- No tests are included. The purchase flow was checked by hand against the running API.
