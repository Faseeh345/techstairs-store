# TechStairs storefront

Next.js (App Router, Cache Components) storefront for [techstairs.co.uk](https://techstairs.co.uk), backed by headless WooCommerce at `https://api.techstairs.co.uk`.

## Getting started

```bash
cp .env.local.example .env.local   # fill in real keys
npm install
npm run dev                        # http://localhost:3000
```

With empty or placeholder keys the site runs on a built-in demo catalogue (`src/lib/demo-data.ts`) and checkout shows a "payments not configured" notice instead of the Stripe Payment Element.

| Variable | Used for |
| --- | --- |
| `WC_STORE_URL`, `WC_CONSUMER_KEY`, `WC_CONSUMER_SECRET` | Catalogue, server-side pricing, order creation, upload script |
| `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Payment Element (GBP, automatic payment methods) |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | SEO copy in the upload script (default `claude-sonnet-4-5`) |
| `NEXT_PUBLIC_SITE_URL` | Canonical URLs and JSON-LD |

## How it fits together

- `src/lib/woocommerce.ts` – typed WooCommerce helpers. `getCatalog()` is cached (`'use cache'`, `cacheLife('minutes')`, tag `catalog`) and falls back to demo data on missing keys or API errors. `priceCartLines()` re-prices every basket line live, uncached.
- `src/app/product/[slug]` – variant selector (Storage / Colour / Condition) with client-side price, stock, battery and SKU updates, plus Product JSON-LD with an `AggregateOffer` per variation.
- Cart – `src/components/cart/*`, persisted to `localStorage` via `useSyncExternalStore`.
- Checkout – `POST /api/create-payment-intent` computes the amount server-side and stores the cart in PaymentIntent metadata. After confirmation the success page calls `POST /api/orders`, which re-verifies the PaymentIntent with Stripe and creates the WooCommerce order (`set_paid: true`, `transaction_id` = PaymentIntent ID). The order ID is written back to PaymentIntent metadata so retries don't duplicate orders.

## Uploading inventory

```bash
npx tsx scripts/upload-products.ts --dry-run      # preview, no writes
npx tsx scripts/upload-products.ts                # create/update in WooCommerce
npx tsx scripts/upload-products.ts --only macbook --no-ai
```

`scripts/inventory.csv` columns: `model,brand,category,storage,color,condition,battery_health,price,stock,image_url`. Rows are grouped by `model` into one variable product (matched by SKU `TS-<MODEL>` then slug); variations are matched by SKU. Unreachable image URLs are skipped rather than failing the product.

## Checks

```bash
npm run build && npm run lint
```
