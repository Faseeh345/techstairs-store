import "server-only";
import WooCommerceRestApi from "@woocommerce/woocommerce-rest-api";
import { unstable_cache } from "next/cache";
import catalogSnapshot from "@/data/catalog-snapshot.json";
import { DEMO_CATALOG } from "./demo-data";
import { getWooConfig } from "./env";
import { stripTags } from "./format";
import { CONDITIONS } from "./grading";
import { defaultHighlights, parseRam } from "./product-specs";
import type {
  AttributeKey,
  CartLineInput,
  Catalog,
  Category,
  PricedLine,
  Product,
  ProductVariation,
} from "./types";

function normalizeSnapshotProduct(raw: Product): Product {
  const ram =
    raw.ram ??
    parseRam(raw.name, raw.shortDescription, ...(raw.description ?? [])) ??
    null;
  const highlights =
    raw.highlights?.length > 0
      ? raw.highlights
      : defaultHighlights({
          ram,
          categorySlug: raw.categorySlug,
          attributeOptions: raw.attributeOptions,
          variations: raw.variations,
        });
  return { ...raw, ram, highlights };
}

/** Build-time WooCommerce snapshot – used when live Hostinger API is down/unconfigured. */
const SNAPSHOT_CATALOG: Catalog = {
  source: "woocommerce",
  categories: catalogSnapshot.categories as Category[],
  products: (catalogSnapshot.products as Product[]).map(normalizeSnapshotProduct),
};

/* ---------- Raw WooCommerce REST shapes (only the fields we use) ---------- */

interface WCMeta {
  key: string;
  value: unknown;
}

interface WCImage {
  src: string;
  alt?: string;
}

interface WCCategory {
  id: number;
  name: string;
  slug: string;
  count: number;
  parent: number;
}

interface WCAttribute {
  id: number;
  name: string;
  slug?: string;
  options?: string[];
  option?: string;
  variation?: boolean;
}

interface WCProduct {
  id: number;
  name: string;
  slug: string;
  sku: string;
  type: string;
  status: string;
  featured: boolean;
  description: string;
  short_description: string;
  price: string;
  regular_price: string;
  sale_price: string;
  stock_status: "instock" | "outofstock" | "onbackorder";
  stock_quantity: number | null;
  manage_stock: boolean;
  purchasable: boolean;
  categories: { id: number; name: string; slug: string }[];
  images: WCImage[];
  attributes: WCAttribute[];
  meta_data: WCMeta[];
}

interface WCVariation {
  id: number;
  sku: string;
  price: string;
  regular_price: string;
  sale_price: string;
  status: string;
  stock_status: "instock" | "outofstock" | "onbackorder";
  stock_quantity: number | null;
  manage_stock: boolean | "parent";
  purchasable: boolean;
  image: WCImage | null;
  attributes: WCAttribute[];
  meta_data: WCMeta[];
  description: string;
}

export class WooCommerceError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = "WooCommerceError";
  }
}

const SHOP_CATEGORIES = ["laptops", "smartphones", "tablets", "accessories"];
const REQUEST_TIMEOUT_MS = 10_000;
/** Catalogue freshness window. Keep short for photo/price updates; not 0 (avoids Hostinger 429s). */
const FETCH_REVALIDATE_SECONDS = 15;
const WC_MAX_ATTEMPTS = 3;
const WC_RETRY_DELAY_MS = 300;

let client: WooCommerceRestApi | null | undefined;

/**
 * Isolate-local copy of the last successful WooCommerce catalogue.
 * Used when Hostinger briefly 429s/times out so we never flip back to the demo set.
 */
let lastGoodCatalog: Catalog | null = null;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryableStatus(status?: number) {
  return status === 429 || (typeof status === "number" && status >= 500);
}

export function getWooClient(): WooCommerceRestApi | null {
  if (client !== undefined) return client;
  const config = getWooConfig();
  client = config
    ? new WooCommerceRestApi({
        url: config.url,
        consumerKey: config.consumerKey,
        consumerSecret: config.consumerSecret,
        version: "wc/v3",
        queryStringAuth: true,
        timeout: REQUEST_TIMEOUT_MS,
      })
    : null;
  return client;
}

function describeError(error: unknown): WooCommerceError {
  if (error instanceof WooCommerceError) return error;
  const e = error as {
    message?: string;
    response?: { status?: number; data?: { message?: string; code?: string } };
  };
  const status = e.response?.status;
  const detail = e.response?.data?.message ?? e.message ?? "Unknown error";
  return new WooCommerceError(`WooCommerce request failed${status ? ` (${status})` : ""}: ${detail}`, status);
}

/** Cached GET against the WooCommerce REST API (Next.js Data Cache, 60s) with 429/5xx retries. */
async function wcGet<T>(endpoint: string, params: Record<string, unknown> = {}) {
  const config = getWooConfig();
  if (!config) throw new WooCommerceError("WooCommerce API keys are not configured.");

  const url = new URL(`${config.url.replace(/\/$/, "")}/wp-json/wc/v3/${endpoint.replace(/^\//, "")}`);
  url.searchParams.set("consumer_key", config.consumerKey);
  url.searchParams.set("consumer_secret", config.consumerSecret);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    url.searchParams.set(key, String(value));
  }

  let lastError: unknown;
  for (let attempt = 1; attempt <= WC_MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url.toString(), {
        headers: { Accept: "application/json" },
        next: { revalidate: FETCH_REVALIDATE_SECONDS },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        let detail = response.statusText;
        try {
          const body = (await response.json()) as { message?: string; code?: string };
          detail = body.message ?? body.code ?? detail;
        } catch {
          // ignore JSON parse failures
        }
        const error = new WooCommerceError(
          `WooCommerce request failed (${response.status}): ${detail}`,
          response.status,
        );
        if (isRetryableStatus(response.status) && attempt < WC_MAX_ATTEMPTS) {
          lastError = error;
          await sleep(WC_RETRY_DELAY_MS * attempt);
          continue;
        }
        throw error;
      }

      return {
        data: (await response.json()) as T,
        totalPages: Number(response.headers.get("x-wp-totalpages") ?? 1),
      };
    } catch (error) {
      lastError = error;
      const err = error instanceof WooCommerceError ? error : describeError(error);
      const causeName = (error as { name?: string })?.name ?? "";
      const retryable =
        isRetryableStatus(err.status) ||
        causeName === "TimeoutError" ||
        causeName === "AbortError" ||
        (err.status === undefined && error instanceof Error && /timeout|aborted|fetch failed|network/i.test(error.message));
      if (retryable && attempt < WC_MAX_ATTEMPTS) {
        await sleep(WC_RETRY_DELAY_MS * attempt);
        continue;
      }
      throw err;
    }
  }

  throw describeError(lastError);
}

async function wcGetAll<T>(endpoint: string, params: Record<string, unknown> = {}) {
  const results: T[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, totalPages } = await wcGet<T[]>(endpoint, { per_page: 100, ...params, page });
    results.push(...data);
    if (page >= totalPages || data.length < 100) break;
  }
  return results;
}

export async function wcPost<T>(endpoint: string, body: unknown): Promise<T> {
  const api = getWooClient();
  if (!api) throw new WooCommerceError("WooCommerce API keys are not configured.");
  try {
    const response = await api.post(endpoint, body);
    return response.data as T;
  } catch (error) {
    throw describeError(error);
  }
}

/* ---------- Mapping ---------- */

function attributeKey(attr: WCAttribute): AttributeKey | null {
  const name = (attr.slug || attr.name).toLowerCase().replace(/^pa_/, "");
  if (name.startsWith("storage") || name === "capacity") return "storage";
  if (name.startsWith("colo")) return "color";
  if (name.startsWith("condition") || name === "grade") return "condition";
  return null;
}

function extractRam(raw: WCProduct): string | null {
  const fromMeta = meta(raw.meta_data, "ts_ram", "ram", "_ram");
  if (fromMeta) {
    const value = String(fromMeta).trim();
    if (value) {
      const match = value.match(/(\d+)\s*GB/i);
      return match ? `${match[1]}GB` : value;
    }
  }
  const ramAttr = raw.attributes.find((a) => {
    const name = (a.slug || a.name).toLowerCase().replace(/^pa_/, "");
    return name === "ram" || name === "memory" || name.startsWith("ram");
  });
  const option = ramAttr?.option ?? ramAttr?.options?.[0];
  if (option) {
    const match = String(option).match(/(\d+)\s*GB/i);
    return match ? `${match[1]}GB` : String(option).trim();
  }
  return parseRam(raw.name, stripTags(raw.short_description || ""), stripTags(raw.description || ""));
}

function meta(list: WCMeta[], ...keys: string[]) {
  for (const key of keys) {
    const found = list.find((m) => m.key === key);
    if (found && found.value !== "" && found.value != null) return found.value;
  }
  return undefined;
}

function toNumber(value: unknown): number | null {
  const n = typeof value === "number" ? value : parseFloat(String(value ?? ""));
  return Number.isFinite(n) ? n : null;
}

function parseHighlights(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {
      return value.split("\n").map((s) => s.trim()).filter(Boolean);
    }
  }
  return [];
}

function sortOptions(key: AttributeKey, options: string[]) {
  if (key === "condition") {
    return [...options].sort(
      (a, b) => CONDITIONS.indexOf(a as never) - CONDITIONS.indexOf(b as never),
    );
  }
  if (key === "storage") {
    const toGb = (s: string) => {
      const n = parseFloat(s);
      return /tb/i.test(s) ? n * 1024 : n;
    };
    return [...options].sort((a, b) => toGb(a) - toGb(b));
  }
  return options;
}

function mapVariation(raw: WCVariation, parent: WCProduct): ProductVariation {
  const attributes: Record<AttributeKey, string> = { storage: "Standard", color: "Standard", condition: "Good" };
  for (const attr of raw.attributes) {
    const key = attributeKey(attr);
    if (key && attr.option) attributes[key] = attr.option;
  }
  const price = toNumber(raw.price) ?? toNumber(raw.regular_price) ?? 0;
  const regular = toNumber(raw.regular_price);
  const compareAt = toNumber(meta(raw.meta_data, "compare_at_price", "new_price")) ?? (regular && regular > price ? regular : null);
  const battery =
    toNumber(meta(raw.meta_data, "battery_health", "_battery_health")) ??
    toNumber(raw.description.match(/battery[^0-9]{0,30}(\d{2,3})\s*%/i)?.[1]);
  return {
    id: raw.id,
    sku: raw.sku || `${parent.sku}-${raw.id}`,
    price,
    compareAtPrice: compareAt,
    stockQuantity: typeof raw.stock_quantity === "number" ? raw.stock_quantity : null,
    inStock: raw.stock_status !== "outofstock" && raw.purchasable !== false && raw.status === "publish",
    attributes,
    batteryHealth: battery,
    image: raw.image?.src ?? null,
  };
}

/** Map a simple product into a single synthetic variation so the storefront shape stays uniform. */
function mapSimpleVariation(raw: WCProduct): ProductVariation {
  const price = toNumber(raw.price) ?? toNumber(raw.regular_price) ?? 0;
  const regular = toNumber(raw.regular_price);
  const compareAt =
    toNumber(meta(raw.meta_data, "compare_at_price", "new_price")) ?? (regular && regular > price ? regular : null);
  const battery = toNumber(meta(raw.meta_data, "battery_health", "_battery_health"));
  const attributes: Record<AttributeKey, string> = { storage: "Standard", color: "Standard", condition: "Good" };
  for (const attr of raw.attributes) {
    const key = attributeKey(attr);
    const option = attr.option ?? attr.options?.[0];
    if (key && option) attributes[key] = option;
  }
  return {
    id: raw.id,
    sku: raw.sku || String(raw.id),
    price,
    compareAtPrice: compareAt,
    stockQuantity: typeof raw.stock_quantity === "number" ? raw.stock_quantity : null,
    inStock: raw.stock_status !== "outofstock" && raw.purchasable !== false && raw.status === "publish",
    attributes,
    batteryHealth: battery,
    image: raw.images[0]?.src ?? null,
  };
}

function mapProduct(raw: WCProduct, rawVariations: WCVariation[]): Product | null {
  if (raw.status === "private") return null;

  const isSimple = raw.type === "simple" || (raw.type !== "variable" && rawVariations.length === 0);
  const variations = isSimple
    ? [mapSimpleVariation(raw)]
    : rawVariations.filter((v) => v.status !== "private").map((v) => mapVariation(v, raw));
  if (variations.length === 0) return null;

  const attributeOptions = { storage: [], color: [], condition: [] } as Record<AttributeKey, string[]>;
  for (const attr of raw.attributes) {
    const key = attributeKey(attr);
    if (key && attr.options?.length) attributeOptions[key] = sortOptions(key, attr.options);
  }
  for (const key of Object.keys(attributeOptions) as AttributeKey[]) {
    const used = new Set(variations.map((v) => v.attributes[key]));
    const declared = attributeOptions[key].filter((o) => used.has(o));
    const extra = [...used].filter((o) => !declared.includes(o));
    attributeOptions[key] = sortOptions(key, [...declared, ...extra]);
  }

  const category =
    raw.categories.find((c) => SHOP_CATEGORIES.includes(c.slug)) ?? raw.categories[0] ?? { slug: "laptops", name: "Laptops" };
  const prices = variations.map((v) => v.price).filter((p) => p > 0);
  const brandAttr = raw.attributes.find((a) => a.name.toLowerCase() === "brand");
  const description = stripTags(raw.description).split(/\n+/).map((s) => s.trim()).filter(Boolean);
  const ram = extractRam(raw);
  const highlights = parseHighlights(meta(raw.meta_data, "ts_highlights"));
  const ebayItemId = meta(raw.meta_data, "ebay_item_id");
  const productBase = {
    ram,
    categorySlug: category.slug,
    attributeOptions,
    variations,
  };

  return {
    id: raw.id,
    slug: raw.slug,
    sku: raw.sku,
    name: raw.name,
    brand: String(meta(raw.meta_data, "ts_brand") ?? brandAttr?.options?.[0] ?? raw.name.split(" ")[0]),
    categorySlug: category.slug,
    categoryName: category.name,
    shortDescription: stripTags(raw.short_description).replace(/\n+/g, " "),
    description,
    highlights: highlights.length ? highlights : defaultHighlights(productBase),
    ram,
    seoTitle: (meta(raw.meta_data, "ts_seo_title", "rank_math_title", "_yoast_wpseo_title") as string) ?? null,
    images: raw.images.map((i) => i.src),
    attributeOptions,
    variations,
    priceRange: { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 },
    featured: raw.featured,
    ebayItemId: ebayItemId ? String(ebayItemId) : null,
    ebayWatchers: toNumber(meta(raw.meta_data, "ebay_watchers")),
  };
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>) {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (cursor < items.length) {
        const index = cursor++;
        results[index] = await fn(items[index]);
      }
    }),
  );
  return results;
}

/* ---------- Public loaders ---------- */

export async function fetchCategories(): Promise<Category[]> {
  const raw = await wcGetAll<WCCategory>("products/categories", { hide_empty: false });
  return raw
    .filter((c) => SHOP_CATEGORIES.includes(c.slug))
    .map((c) => ({ id: c.id, slug: c.slug, name: c.name, count: c.count }))
    .sort((a, b) => SHOP_CATEGORIES.indexOf(a.slug) - SHOP_CATEGORIES.indexOf(b.slug));
}

/** Published simple + variable products for the storefront catalogue. */
export async function fetchShopProducts(): Promise<WCProduct[]> {
  const products = await wcGetAll<WCProduct>("products", { status: "publish" });
  return products.filter((p) => p.type === "simple" || p.type === "variable");
}

export async function fetchVariations(productId: number): Promise<WCVariation[]> {
  return wcGetAll<WCVariation>(`products/${productId}/variations`);
}

function fallbackCatalog(reason: string): Catalog {
  if (lastGoodCatalog) {
    console.warn(`[woocommerce] ${reason} – serving last good catalogue (${lastGoodCatalog.products.length} products).`);
    return lastGoodCatalog;
  }
  if (SNAPSHOT_CATALOG.products.length > 0) {
    console.warn(`[woocommerce] ${reason} – serving build snapshot (${SNAPSHOT_CATALOG.products.length} products).`);
    return SNAPSHOT_CATALOG;
  }
  console.warn(`[woocommerce] ${reason} – serving demo catalogue.`);
  return DEMO_CATALOG;
}

/**
 * Uncached catalogue load.
 * Prefer live WooCommerce; on failure use last-good → build snapshot → demo (only if nothing else).
 */
export async function loadCatalog(): Promise<Catalog> {
  if (!getWooConfig()) return fallbackCatalog("WooCommerce API keys are not configured");
  try {
    const [categories, rawProducts] = await Promise.all([fetchCategories(), fetchShopProducts()]);
    const products = (
      await mapWithConcurrency(rawProducts, 4, async (p) => {
        if (p.type === "simple") return mapProduct(p, []);
        return mapProduct(p, await fetchVariations(p.id));
      })
    ).filter((p): p is Product => p !== null);

    if (products.length === 0) return fallbackCatalog("Empty product list from WooCommerce");

    const catalog: Catalog = {
      source: "woocommerce",
      categories: categories.length ? categories : (lastGoodCatalog?.categories ?? SNAPSHOT_CATALOG.categories),
      products,
    };
    lastGoodCatalog = catalog;
    return catalog;
  } catch (error) {
    return fallbackCatalog(describeError(error).message);
  }
}

const cachedLoadCatalog = unstable_cache(
  async (): Promise<Catalog> => loadCatalog(),
  ["catalog"],
  { revalidate: FETCH_REVALIDATE_SECONDS, tags: ["catalog"] },
);

export async function getCatalog(): Promise<Catalog> {
  try {
    return await cachedLoadCatalog();
  } catch (error) {
    return fallbackCatalog(`cached load failed (${describeError(error).message})`);
  }
}

export async function getCategories() {
  return (await getCatalog()).categories;
}

export async function getProducts(categorySlug?: string) {
  const { products } = await getCatalog();
  return categorySlug ? products.filter((p) => p.categorySlug === categorySlug) : products;
}

export async function getFeaturedProducts(limit = 8) {
  const products = await getProducts();
  const featured = products.filter((p) => p.featured);
  return (featured.length >= 4 ? featured : products).slice(0, limit);
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/["'’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function pickBestSlugMatch(products: Product[], slug: string): Product | undefined {
  const exact = products.find((p) => p.slug === slug);
  if (exact) return exact;
  const byName = products.find((p) => slugify(p.name) === slug);
  if (byName) return byName;
  // Only map long eBay-style URLs onto a shorter canonical slug (slug === product.slug + "-...").
  // Prefer variable products (more variations), then the longest matching prefix.
  const prefixed = products
    .filter((p) => slug.startsWith(`${p.slug}-`))
    .sort((a, b) => {
      const byVariations = b.variations.length - a.variations.length;
      if (byVariations !== 0) return byVariations;
      return b.slug.length - a.slug.length;
    });
  return prefixed[0];
}

/**
 * Resolve a storefront product by URL slug.
 * Always searches the published catalogue (simple + variable) first so PDP URLs match the homepage.
 */
export async function getProductBySlug(slug: string): Promise<Product | null> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;

  const products = await getProducts();
  const fromCatalog = pickBestSlugMatch(products, normalized);
  if (fromCatalog) return fromCatalog;

  // Snapshot / demo already searched via getProducts(); try a direct WC lookup next.
  if (!getWooConfig()) return pickBestSlugMatch(SNAPSHOT_CATALOG.products, normalized) ?? null;

  try {
    const { data } = await wcGet<WCProduct[]>("products", {
      slug: normalized,
      status: "publish",
    });
    const raw =
      data.find((p) => p.slug === normalized || slugify(p.name) === normalized) ??
      data.find((p) => normalized.startsWith(`${p.slug}-`)) ??
      data[0];
    if (!raw) return pickBestSlugMatch(SNAPSHOT_CATALOG.products, normalized) ?? null;

    if (raw.type === "variable") return mapProduct(raw, await fetchVariations(raw.id));
    return mapProduct(raw, []);
  } catch (error) {
    console.error(`[woocommerce] getProductBySlug(${normalized}): ${describeError(error).message}`);
    return pickBestSlugMatch(SNAPSHOT_CATALOG.products, normalized) ?? null;
  }
}

export function variantLabel(variation: ProductVariation) {
  return [variation.attributes.storage, variation.attributes.color, variation.attributes.condition]
    .filter((v) => v && v !== "Standard")
    .join(" · ");
}

export class PricingError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

function findInCatalogs(productId: number, variationId: number, catalogs: Catalog[]) {
  for (const catalog of catalogs) {
    const product = catalog.products.find((p) => p.id === productId) ?? null;
    const variation = product?.variations.find((v) => v.id === variationId);
    if (product && variation) return { product, variation };
  }
  return { product: null, variation: undefined };
}

/**
 * Re-prices cart lines from live WooCommerce when available.
 * Falls back to the active catalogue / build snapshot so checkout still works if Hostinger is briefly down.
 */
export async function priceCartLines(lines: CartLineInput[]): Promise<PricedLine[]> {
  if (!Array.isArray(lines) || lines.length === 0) throw new PricingError("Your basket is empty.");
  if (lines.length > 25) throw new PricingError("Too many items in basket.");

  const fallbackCatalogs = [await getCatalog(), SNAPSHOT_CATALOG, DEMO_CATALOG];

  return Promise.all(
    lines.map(async (line) => {
      const productId = Number(line.productId);
      const variationId = Number(line.variationId);
      const quantity = Math.floor(Number(line.quantity));
      if (!Number.isInteger(productId) || !Number.isInteger(variationId) || quantity < 1 || quantity > 5) {
        throw new PricingError("Invalid basket line.");
      }

      let product: Product | null = null;
      let variation: ProductVariation | undefined;

      if (getWooConfig()) {
        try {
          const { data: rawProduct } = await wcGet<WCProduct>(`products/${productId}`);
          if (rawProduct.type === "simple" || variationId === rawProduct.id) {
            product = mapProduct(rawProduct, []);
            variation = product?.variations[0];
          } else {
            const { data: rawVariation } = await wcGet<WCVariation>(`products/${productId}/variations/${variationId}`);
            variation = mapVariation(rawVariation, rawProduct);
            product = { name: rawProduct.name } as Product;
          }
        } catch (error) {
          const err = describeError(error);
          if (err.status === 404) {
            throw new PricingError("An item in your basket is no longer available.", 409);
          }
          console.warn(`[woocommerce] Live pricing failed for #${productId}: ${err.message} – using catalogue fallback.`);
        }
      }

      if (!product || !variation) {
        ({ product, variation } = findInCatalogs(productId, variationId, fallbackCatalogs));
      }

      if (!product || !variation) throw new PricingError("An item in your basket is no longer available.", 409);
      if (!variation.inStock || variation.price <= 0) {
        throw new PricingError(`${product.name} (${variantLabel(variation) || "standard"}) is out of stock.`, 409);
      }
      if (variation.stockQuantity !== null && quantity > variation.stockQuantity) {
        throw new PricingError(
          `Only ${variation.stockQuantity} of ${product.name} (${variantLabel(variation) || "standard"}) left in stock.`,
          409,
        );
      }

      return {
        productId,
        variationId: variation.id,
        quantity,
        name: product.name,
        sku: variation.sku,
        variantLabel: variantLabel(variation),
        unitPrice: variation.price,
        lineTotal: Math.round(variation.price * quantity * 100) / 100,
      };
    }),
  );
}

/** Look up an existing WooCommerce order by Stripe PaymentIntent id (cross-isolate idempotency). */
export async function findOrderByTransactionId(transactionId: string): Promise<{ id: number; number: string } | null> {
  if (!getWooConfig()) return null;
  try {
    const { data } = await wcGet<Array<{ id: number; number: string; transaction_id?: string }>>("orders", {
      search: transactionId,
      per_page: 20,
      orderby: "date",
      order: "desc",
    });
    const match = data.find((order) => order.transaction_id === transactionId);
    return match ? { id: match.id, number: match.number } : null;
  } catch (error) {
    console.warn(`[woocommerce] findOrderByTransactionId(${transactionId}): ${describeError(error).message}`);
    return null;
  }
}
