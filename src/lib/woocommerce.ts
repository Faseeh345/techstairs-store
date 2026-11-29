import "server-only";
import WooCommerceRestApi from "@woocommerce/woocommerce-rest-api";
import { unstable_cache } from "next/cache";
import { DEMO_CATALOG } from "./demo-data";
import { getWooConfig } from "./env";
import { stripTags } from "./format";
import { CONDITIONS } from "./grading";
import type {
  AttributeKey,
  CartLineInput,
  Catalog,
  Category,
  PricedLine,
  Product,
  ProductVariation,
} from "./types";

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

let client: WooCommerceRestApi | null | undefined;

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

async function wcGet<T>(api: WooCommerceRestApi, endpoint: string, params: Record<string, unknown> = {}) {
  try {
    const response = await api.get(endpoint, params);
    return { data: response.data as T, totalPages: Number(response.headers?.["x-wp-totalpages"] ?? 1) };
  } catch (error) {
    throw describeError(error);
  }
}

async function wcGetAll<T>(api: WooCommerceRestApi, endpoint: string, params: Record<string, unknown> = {}) {
  const results: T[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, totalPages } = await wcGet<T[]>(api, endpoint, { per_page: 100, ...params, page });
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

function mapProduct(raw: WCProduct, rawVariations: WCVariation[]): Product | null {
  const variations = rawVariations.filter((v) => v.status !== "private").map((v) => mapVariation(v, raw));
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
    highlights: parseHighlights(meta(raw.meta_data, "ts_highlights")),
    seoTitle: (meta(raw.meta_data, "ts_seo_title", "rank_math_title", "_yoast_wpseo_title") as string) ?? null,
    images: raw.images.map((i) => i.src),
    attributeOptions,
    variations,
    priceRange: { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 },
    featured: raw.featured,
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

export async function fetchCategories(api: WooCommerceRestApi): Promise<Category[]> {
  const raw = await wcGetAll<WCCategory>(api, "products/categories", { hide_empty: false });
  return raw
    .filter((c) => SHOP_CATEGORIES.includes(c.slug))
    .map((c) => ({ id: c.id, slug: c.slug, name: c.name, count: c.count }))
    .sort((a, b) => SHOP_CATEGORIES.indexOf(a.slug) - SHOP_CATEGORIES.indexOf(b.slug));
}

export async function fetchVariableProducts(api: WooCommerceRestApi): Promise<WCProduct[]> {
  return wcGetAll<WCProduct>(api, "products", { type: "variable", status: "publish" });
}

export async function fetchVariations(api: WooCommerceRestApi, productId: number): Promise<WCVariation[]> {
  return wcGetAll<WCVariation>(api, `products/${productId}/variations`);
}

/** Uncached catalogue load. Falls back to demo data if keys are missing or the API fails. */
export async function loadCatalog(): Promise<Catalog> {
  const api = getWooClient();
  if (!api) return DEMO_CATALOG;
  try {
    const [categories, rawProducts] = await Promise.all([fetchCategories(api), fetchVariableProducts(api)]);
    const products = (
      await mapWithConcurrency(rawProducts, 4, async (p) => mapProduct(p, await fetchVariations(api, p.id)))
    ).filter((p): p is Product => p !== null);
    if (products.length === 0) {
      console.warn("[woocommerce] No variable products found – serving demo catalogue.");
      return DEMO_CATALOG;
    }
    return { source: "woocommerce", categories: categories.length ? categories : DEMO_CATALOG.categories, products };
  } catch (error) {
    console.error(`[woocommerce] ${describeError(error).message} – serving demo catalogue.`);
    return DEMO_CATALOG;
  }
}

export const getCatalog = unstable_cache(
  async (): Promise<Catalog> => loadCatalog(),
  ["catalog"],
  { revalidate: 60, tags: ["catalog"] },
);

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

export async function getProductBySlug(slug: string) {
  const { products } = await getCatalog();
  return products.find((p) => p.slug === slug) ?? null;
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

/**
 * Re-prices cart lines from the source of truth (live WooCommerce when configured,
 * otherwise demo data). Never trusts client-supplied prices.
 */
export async function priceCartLines(lines: CartLineInput[]): Promise<PricedLine[]> {
  if (!Array.isArray(lines) || lines.length === 0) throw new PricingError("Your basket is empty.");
  if (lines.length > 25) throw new PricingError("Too many items in basket.");

  const api = getWooClient();
  return Promise.all(
    lines.map(async (line) => {
      const productId = Number(line.productId);
      const variationId = Number(line.variationId);
      const quantity = Math.floor(Number(line.quantity));
      if (!Number.isInteger(productId) || !Number.isInteger(variationId) || quantity < 1 || quantity > 5) {
        throw new PricingError("Invalid basket line.");
      }

      let product: Product | null;
      let variation: ProductVariation | undefined;
      if (api) {
        const [{ data: rawProduct }, { data: rawVariation }] = await Promise.all([
          wcGet<WCProduct>(api, `products/${productId}`),
          wcGet<WCVariation>(api, `products/${productId}/variations/${variationId}`),
        ]).catch((error) => {
          const err = describeError(error);
          throw new PricingError(
            err.status === 404 ? "An item in your basket is no longer available." : err.message,
            err.status === 404 ? 409 : 502,
          );
        });
        variation = mapVariation(rawVariation, rawProduct);
        product = { name: rawProduct.name } as Product;
      } else {
        product = DEMO_CATALOG.products.find((p) => p.id === productId) ?? null;
        variation = product?.variations.find((v) => v.id === variationId);
      }

      if (!product || !variation) throw new PricingError("An item in your basket is no longer available.", 409);
      if (!variation.inStock || variation.price <= 0) {
        throw new PricingError(`${product.name} (${variantLabel(variation)}) is out of stock.`, 409);
      }
      if (variation.stockQuantity !== null && quantity > variation.stockQuantity) {
        throw new PricingError(
          `Only ${variation.stockQuantity} of ${product.name} (${variantLabel(variation)}) left in stock.`,
          409,
        );
      }

      return {
        productId,
        variationId,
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
