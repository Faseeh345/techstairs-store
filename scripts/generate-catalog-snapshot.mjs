/**
 * Bake the live WooCommerce catalogue into src/data/catalog-snapshot.json
 * so Cloudflare Workers can still serve product pages when Hostinger is unreachable.
 *
 *   node scripts/generate-catalog-snapshot.mjs
 */
import { config } from "dotenv";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

config({ path: ".env.local", quiet: true });

const base = (process.env.WC_STORE_URL || "https://api.techstairs.co.uk").replace(/\/$/, "");
const key = process.env.WC_CONSUMER_KEY;
const secret = process.env.WC_CONSUMER_SECRET;
if (!key?.startsWith("ck_") || !secret?.startsWith("cs_")) {
  // Keep the committed snapshot so Cloudflare builds still ship a usable fallback.
  console.warn("WC keys unavailable – keeping existing src/data/catalog-snapshot.json");
  process.exit(0);
}

async function wcGet(endpoint, params = {}) {
  const url = new URL(`${base}/wp-json/wc/v3/${endpoint}`);
  url.searchParams.set("consumer_key", key);
  url.searchParams.set("consumer_secret", secret);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${endpoint} → ${res.status}`);
  return res.json();
}

async function wcGetAll(endpoint, params = {}) {
  const all = [];
  for (let page = 1; page <= 20; page++) {
    const batch = await wcGet(endpoint, { per_page: 100, page, ...params });
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

function toNumber(value) {
  const n = typeof value === "number" ? value : parseFloat(String(value ?? ""));
  return Number.isFinite(n) ? n : null;
}

function meta(list, ...keys) {
  for (const keyName of keys) {
    const found = list?.find((m) => m.key === keyName);
    if (found && found.value !== "" && found.value != null) return found.value;
  }
  return undefined;
}

/** "Was" price: explicit meta, otherwise the WooCommerce regular price when it is above the selling price. */
function compareAtFor(raw, price) {
  const regular = toNumber(raw.regular_price);
  return toNumber(meta(raw.meta_data, "compare_at_price", "new_price")) ?? (regular && regular > price ? regular : null);
}

function attrKey(attr) {
  const name = (attr.slug || attr.name || "").toLowerCase().replace(/^pa_/, "");
  if (name.startsWith("storage") || name === "capacity") return "storage";
  if (name.startsWith("colo")) return "color";
  if (name.startsWith("condition") || name === "grade") return "condition";
  return null;
}

function mapSimple(raw) {
  const price = toNumber(raw.price) ?? toNumber(raw.regular_price) ?? 0;
  const compareAt = compareAtFor(raw, price);
  const attributes = { storage: "Standard", color: "Standard", condition: "Good" };
  for (const attr of raw.attributes || []) {
    const keyName = attrKey(attr);
    const option = attr.option ?? attr.options?.[0];
    if (keyName && option) attributes[keyName] = option;
  }
  return {
    id: raw.id,
    sku: raw.sku || String(raw.id),
    price,
    compareAtPrice: compareAt,
    stockQuantity: typeof raw.stock_quantity === "number" ? raw.stock_quantity : null,
    inStock: raw.stock_status !== "outofstock" && raw.purchasable !== false,
    attributes,
    batteryHealth: toNumber(meta(raw.meta_data, "battery_health")),
    image: raw.images?.[0]?.src ?? null,
  };
}

function mapVariation(raw, parent) {
  const attributes = { storage: "Standard", color: "Standard", condition: "Good" };
  for (const attr of raw.attributes || []) {
    const keyName = attrKey(attr);
    if (keyName && attr.option) attributes[keyName] = attr.option;
  }
  const price = toNumber(raw.price) ?? toNumber(raw.regular_price) ?? 0;
  const compareAt = compareAtFor(raw, price);
  return {
    id: raw.id,
    sku: raw.sku || `${parent.sku}-${raw.id}`,
    price,
    compareAtPrice: compareAt,
    stockQuantity: typeof raw.stock_quantity === "number" ? raw.stock_quantity : null,
    inStock: raw.stock_status !== "outofstock" && raw.purchasable !== false && raw.status === "publish",
    attributes,
    batteryHealth: toNumber(meta(raw.meta_data, "battery_health")),
    image: raw.image?.src ?? null,
  };
}

function stripTags(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseRam(...texts) {
  for (const text of texts) {
    if (!text) continue;
    const patterns = [
      /(\d+)\s*GB\s*(?:RAM|memory|unified memory)/i,
      /(\d+)\s*GB\s*\/\s*\d+\s*(?:GB\s*)?(?:SSD|HDD)/i,
      /(\d+)GB\/\d+\s*(?:GB\s*)?(?:SSD|HDD)/i,
      /(?:RAM|memory)[:\s]+(\d+)\s*GB/i,
    ];
    for (const pattern of patterns) {
      const match = String(text).match(pattern);
      if (match?.[1]) return `${match[1]}GB`;
    }
  }
  return null;
}

function extractRam(raw) {
  const fromMeta = meta(raw.meta_data, "ts_ram", "ram", "_ram");
  if (fromMeta) {
    const match = String(fromMeta).match(/(\d+)\s*GB/i);
    if (match) return `${match[1]}GB`;
  }
  return parseRam(raw.name, stripTags(raw.short_description), stripTags(raw.description));
}

function formatStorage(storage, categorySlug) {
  if (!storage || storage === "Standard") return null;
  if (/ssd|hdd|nvme/i.test(storage)) return storage;
  if (categorySlug === "laptops" || categorySlug === "tablets") return `${storage} SSD`;
  return storage;
}

function defaultHighlights(ram, categorySlug, attributeOptions) {
  const bullets = [];
  if (ram) bullets.push(`${ram} RAM`);
  const storage = (attributeOptions.storage || []).map((s) => formatStorage(s, categorySlug)).filter(Boolean);
  if (storage.length === 1) bullets.push(storage[0]);
  else if (storage.length > 1) bullets.push(`Storage options: ${storage.join(", ")}`);
  const conditions = (attributeOptions.condition || []).filter((c) => c !== "Standard");
  if (conditions.length === 1) bullets.push(`${conditions[0]} cosmetic condition – fully functional`);
  else if (conditions.length > 1) bullets.push(`Graded ${conditions.join(", ")} – fully functional`);
  bullets.push("12-month warranty and 90-day free returns");
  return bullets;
}

function mapProduct(raw, variations) {
  const vars = variations.length ? variations : [mapSimple(raw)];
  const prices = vars.map((v) => v.price).filter((p) => p > 0);
  const category = raw.categories?.[0] || { slug: "laptops", name: "Laptops" };
  const attributeOptions = { storage: [], color: [], condition: [] };
  for (const keyName of Object.keys(attributeOptions)) {
    attributeOptions[keyName] = [...new Set(vars.map((v) => v.attributes[keyName]))];
  }
  const ram = extractRam(raw);
  const metaHighlights = meta(raw.meta_data, "ts_highlights");
  let highlights = [];
  if (typeof metaHighlights === "string" && metaHighlights.trim()) {
    try {
      const parsed = JSON.parse(metaHighlights);
      if (Array.isArray(parsed)) highlights = parsed.map(String);
    } catch {
      highlights = metaHighlights.split("\n").map((s) => s.trim()).filter(Boolean);
    }
  }
  return {
    id: raw.id,
    slug: raw.slug,
    sku: raw.sku,
    name: raw.name,
    brand: String(meta(raw.meta_data, "ts_brand") || raw.name.split(" ")[0]),
    categorySlug: category.slug,
    categoryName: category.name,
    shortDescription: stripTags(raw.short_description),
    description: stripTags(raw.description)
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean),
    highlights: highlights.length ? highlights : defaultHighlights(ram, category.slug, attributeOptions),
    ram,
    seoTitle: meta(raw.meta_data, "ts_seo_title") || null,
    images: (raw.images || []).map((i) => i.src),
    attributeOptions,
    variations: vars,
    priceRange: { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 },
    featured: !!raw.featured,
    ebayItemId: meta(raw.meta_data, "ebay_item_id") ? String(meta(raw.meta_data, "ebay_item_id")) : null,
    ebayWatchers: toNumber(meta(raw.meta_data, "ebay_watchers")),
  };
}

const rawProducts = (await wcGetAll("products", { status: "publish" })).filter(
  (p) => p.type === "simple" || p.type === "variable",
);
const categories = (await wcGetAll("products/categories", { hide_empty: false }))
  .filter((c) => ["laptops", "smartphones", "tablets", "accessories"].includes(c.slug))
  .map((c) => ({ id: c.id, slug: c.slug, name: c.name, count: c.count }));

const products = [];
for (const raw of rawProducts) {
  if (raw.type === "simple") {
    products.push(mapProduct(raw, []));
    continue;
  }
  const variations = (await wcGetAll(`products/${raw.id}/variations`))
    .filter((v) => v.status !== "private")
    .map((v) => mapVariation(v, raw));
  const mapped = mapProduct(raw, variations);
  if (mapped.variations.length) products.push(mapped);
}

const catalog = {
  source: "woocommerce",
  generatedAt: new Date().toISOString(),
  categories,
  products,
};

const outDir = path.resolve("src/data");
mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "catalog-snapshot.json");
writeFileSync(outFile, JSON.stringify(catalog, null, 2));
console.log(`Wrote ${products.length} products → ${outFile}`);
for (const p of products) console.log(`  • ${p.slug} (${p.variations.length} variation(s))`);
