/**
 * Copy eBay watcher counts onto the matching WooCommerce products so the storefront can show
 * "N watching on eBay". Matches each active eBay listing to a website product by title.
 *
 *   node scripts/sync-ebay-watchers.mjs --dry-run
 *   node scripts/sync-ebay-watchers.mjs
 *
 * Needs EBAY_USER_TOKEN (an eBay OAuth user token, valid for about two hours) plus the WooCommerce keys
 * in .env.local. Sold-out and ended listings are reset to 0 watchers.
 */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const DRY_RUN = process.argv.includes("--dry-run");
const base = (process.env.WC_STORE_URL || "https://api.techstairs.co.uk").replace(/\/$/, "");
const wcAuth = Buffer.from(`${process.env.WC_CONSUMER_KEY}:${process.env.WC_CONSUMER_SECRET}`).toString("base64");
const ebayToken = process.env.EBAY_USER_TOKEN;

if (!process.env.WC_CONSUMER_KEY || !process.env.WC_CONSUMER_SECRET) throw new Error("WooCommerce keys missing in .env.local");
if (!ebayToken) throw new Error("EBAY_USER_TOKEN missing in .env.local");

async function wc(endpoint, options = {}) {
  const res = await fetch(`${base}/wp-json/wc/v3/${endpoint}`, {
    ...options,
    headers: { Authorization: `Basic ${wcAuth}`, "Content-Type": "application/json", ...(options.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`WooCommerce ${endpoint} → ${res.status} ${await res.text()}`);
  return res.json();
}

function xmlValue(block, tag) {
  return block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([^<]*)</${tag}>`))?.[1]?.trim() ?? "";
}

function decode(text) {
  return text.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
}

async function activeEbayListings() {
  const listings = [];
  for (let page = 1; page <= 10; page++) {
    const body = `<?xml version="1.0" encoding="utf-8"?><GetMyeBaySellingRequest xmlns="urn:ebay:apis:eBLBaseComponents"><ActiveList><Include>true</Include><Pagination><EntriesPerPage>200</EntriesPerPage><PageNumber>${page}</PageNumber></Pagination></ActiveList><ErrorLanguage>en_GB</ErrorLanguage></GetMyeBaySellingRequest>`;
    const res = await fetch("https://api.ebay.com/ws/api.dll", {
      method: "POST",
      headers: {
        "X-EBAY-API-CALL-NAME": "GetMyeBaySelling",
        "X-EBAY-API-SITEID": "3",
        "X-EBAY-API-COMPATIBILITY-LEVEL": "1193",
        "X-EBAY-API-IAF-TOKEN": ebayToken,
        "Content-Type": "text/xml",
      },
      body,
    });
    const xml = await res.text();
    const ack = xmlValue(xml, "Ack");
    if (ack !== "Success" && ack !== "Warning") {
      throw new Error(`eBay returned ${ack || res.status}: ${decode(xmlValue(xml, "LongMessage")) || "no message"}`);
    }
    const items = [...xml.matchAll(/<Item>([\s\S]*?)<\/Item>/g)].map((m) => m[1]);
    for (const item of items) {
      listings.push({
        itemId: xmlValue(item, "ItemID"),
        title: decode(xmlValue(item, "Title")),
        watchers: Number(xmlValue(item, "WatchCount") || 0),
      });
    }
    const totalPages = Number(xmlValue(xml, "TotalNumberOfPages") || 1);
    if (page >= totalPages) break;
  }
  return listings;
}

const STOP = new Set(["original", "orignal", "charger", "included", "gb", "ram", "ssd", "core", "intel", "gen", "generation"]);
const tokens = (text) =>
  new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .split(" ")
      .filter((t) => t && !STOP.has(t)),
  );

function similarity(a, b) {
  const ta = tokens(a);
  const tb = tokens(b);
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared++;
  return shared / (ta.size + tb.size - shared || 1);
}

const [listings, products] = await Promise.all([
  activeEbayListings(),
  wc("products?status=publish&per_page=100"),
]);

console.log(`eBay active listings: ${listings.length}; website products: ${products.length}`);

// Best title match for every (listing, product) pair, assigned one-to-one from the strongest match down.
const pairs = [];
for (const listing of listings) for (const product of products) pairs.push({ listing, product, score: similarity(listing.title, product.name) });
pairs.sort((x, y) => y.score - x.score);

const usedListings = new Set();
const usedProducts = new Set();
const matched = new Map();
for (const pair of pairs) {
  if (pair.score < 0.6) break;
  if (usedListings.has(pair.listing.itemId) || usedProducts.has(pair.product.id)) continue;
  usedListings.add(pair.listing.itemId);
  usedProducts.add(pair.product.id);
  matched.set(pair.product.id, pair);
}

for (const product of products) {
  const pair = matched.get(product.id);
  const itemId = pair?.listing.itemId ?? "";
  const watchers = pair?.listing.watchers ?? 0;
  const label = `${product.name.slice(0, 50)} → ${pair ? `eBay ${itemId} (${watchers} watching, match ${pair.score.toFixed(2)})` : "no active eBay listing, watchers 0"}`;
  console.log(`  ${DRY_RUN ? "[dry-run] " : ""}${label}`);
  if (DRY_RUN) continue;
  await wc(`products/${product.id}`, {
    method: "PUT",
    body: JSON.stringify({
      meta_data: [
        { key: "ebay_item_id", value: itemId },
        { key: "ebay_watchers", value: String(watchers) },
      ],
    }),
  });
}

console.log(DRY_RUN ? "Dry run complete – nothing written." : "Synced eBay watcher counts to WooCommerce.");
