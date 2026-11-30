/**
 * Upload refurbished inventory from CSV into WooCommerce as variable products.
 *
 *   npx tsx scripts/upload-products.ts --dry-run
 *   npx tsx scripts/upload-products.ts [--file scripts/inventory.csv] [--only "MacBook"] [--no-ai]
 *
 * Rows are grouped by `model` into one variable product with Storage / Color / Condition variations.
 */
import { config as loadEnv } from "dotenv";
import { readFileSync } from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import WooCommerceRestApi from "@woocommerce/woocommerce-rest-api";
import { parse } from "csv-parse/sync";

loadEnv({ path: path.resolve(process.cwd(), ".env.local"), quiet: true });
loadEnv({ quiet: true });

/* ---------------- CLI ---------------- */

const argv = process.argv.slice(2);
const flag = (name: string) => argv.includes(`--${name}`);
const option = (name: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};

const DRY_RUN = flag("dry-run");
const USE_AI = !flag("no-ai");
const CSV_PATH = path.resolve(process.cwd(), option("file") ?? "scripts/inventory.csv");
const ONLY = option("only")?.toLowerCase();
const MODEL = process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-5";

const PLACEHOLDER = /your|placeholder|xxx|changeme|replace|example/i;
const real = (v: string | undefined, prefix: string) => !!v && v.startsWith(prefix) && !PLACEHOLDER.test(v);

/* ---------------- Types ---------------- */

const CONDITIONS = ["Pristine", "Good", "Fair"] as const;
type Condition = (typeof CONDITIONS)[number];

interface Row {
  model: string;
  /** Full storefront / listing title. Falls back to `model` when omitted. */
  title: string;
  brand: string;
  category: string;
  storage: string;
  ram: string | null;
  color: string;
  condition: Condition;
  batteryHealth: number | null;
  price: number;
  stock: number;
  imageUrl: string | null;
  line: number;
}

interface SeoContent {
  seo_title: string;
  meta_description: string;
  short_description: string;
  highlights: string[];
}

interface WCAttribute {
  id: number;
  name: string;
  slug: string;
}

interface WCTerm {
  id: number;
  name: string;
  slug: string;
}

interface WCCategory {
  id: number;
  name: string;
  slug: string;
}

interface WCProduct {
  id: number;
  sku: string;
  slug: string;
  name: string;
}

interface WCVariation {
  id: number;
  sku: string;
}

interface BatchResult {
  create?: { id: number; sku?: string; error?: { message: string } }[];
  update?: { id: number; sku?: string; error?: { message: string } }[];
}

/* ---------------- Helpers ---------------- */

const log = {
  info: (msg: string) => console.log(msg),
  step: (msg: string) => console.log(`  • ${msg}`),
  warn: (msg: string) => console.warn(`  ! ${msg}`),
  error: (msg: string) => console.error(`  ✗ ${msg}`),
};

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/["'’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const skuPart = (s: string) => slugify(s).toUpperCase();

const money = (n: number) => n.toFixed(2);

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function describeError(error: unknown) {
  const e = error as { message?: string; response?: { status?: number; data?: { message?: string; code?: string } } };
  if (e.response) return `HTTP ${e.response.status}: ${e.response.data?.message ?? e.response.data?.code ?? "unknown error"}`;
  return e.message ?? String(error);
}

function parseInventory(file: string): Row[] {
  const records = parse(readFileSync(file, "utf8"), {
    columns: (header: string[]) => header.map((h) => h.trim().toLowerCase()),
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, string>[];

  const required = ["model", "brand", "category", "storage", "color", "condition", "battery_health", "price", "stock", "image_url"];
  const missing = required.filter((c) => !(c in (records[0] ?? {})));
  if (missing.length) throw new Error(`CSV is missing columns: ${missing.join(", ")}`);

  const rows: Row[] = [];
  records.forEach((r, i) => {
    const line = i + 2;
    const condition = CONDITIONS.find((c) => c.toLowerCase() === r.condition.toLowerCase());
    const price = Number(r.price);
    const stock = Number.parseInt(r.stock, 10);
    const battery = r.battery_health ? Number.parseInt(r.battery_health, 10) : null;
    const ramRaw = (r.ram || "").trim();
    const ramMatch = ramRaw.match(/(\d+)\s*GB/i);
    const ram = ramMatch ? `${ramMatch[1]}GB` : ramRaw || null;
    const problems = [
      !r.model && "model is empty",
      !condition && `condition "${r.condition}" must be one of ${CONDITIONS.join("/")}`,
      !(price > 0) && `price "${r.price}" is invalid`,
      !(stock >= 0) && `stock "${r.stock}" is invalid`,
      battery !== null && !(battery > 0 && battery <= 100) && `battery_health "${r.battery_health}" is invalid`,
      ramRaw && !ramMatch && `ram "${r.ram}" should look like 8GB or 16GB`,
    ].filter(Boolean);
    if (problems.length) {
      log.warn(`Skipping CSV line ${line}: ${problems.join("; ")}`);
      return;
    }
    rows.push({
      model: r.model,
      title: (r.title || r.model).trim(),
      brand: r.brand,
      category: r.category || "Laptops",
      storage: r.storage || "Standard",
      ram,
      color: r.color || "Standard",
      condition: condition!,
      batteryHealth: battery,
      price,
      stock,
      imageUrl: r.image_url || null,
      line,
    });
  });
  return rows;
}

function groupByModel(rows: Row[]) {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const list = groups.get(row.model) ?? [];
    const dupe = list.find((r) => r.storage === row.storage && r.color === row.color && r.condition === row.condition);
    if (dupe) {
      log.warn(`CSV line ${row.line} duplicates line ${dupe.line} (${row.model} ${row.storage}/${row.color}/${row.condition}); using the later row.`);
      list.splice(list.indexOf(dupe), 1);
    }
    list.push(row);
    groups.set(row.model, list);
  }
  return groups;
}

const variationSku = (parentSku: string, r: Row) =>
  [parentSku, skuPart(r.storage), skuPart(r.color), skuPart(r.condition)].join("-");

const unique = <T,>(list: T[]) => [...new Set(list)];

function sortStorage(values: string[]) {
  const gb = (s: string) => (/tb/i.test(s) ? parseFloat(s) * 1024 : parseFloat(s) || 0);
  return [...values].sort((a, b) => gb(a) - gb(b));
}

const imageCache = new Map<string, boolean>();
async function imageReachable(url: string) {
  if (imageCache.has(url)) return imageCache.get(url)!;
  let ok = false;
  try {
    const res = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(6000) });
    ok = res.ok && (res.headers.get("content-type") ?? "").startsWith("image/");
  } catch {
    ok = false;
  }
  imageCache.set(url, ok);
  return ok;
}

/* ---------------- AI copy ---------------- */

const SEO_SCHEMA = {
  type: "object",
  properties: {
    seo_title: { type: "string", description: "Max 60 characters. Include 'Refurbished' and the model name." },
    meta_description: { type: "string", description: "Max 155 characters, UK English, mentions warranty or returns." },
    short_description: { type: "string", description: "2-3 sentences of UK English product copy, no HTML." },
    highlights: {
      type: "array",
      items: { type: "string" },
      description: "4-5 concise bullet highlights (specs and buyer benefits).",
    },
  },
  required: ["seo_title", "meta_description", "short_description", "highlights"],
  additionalProperties: false,
};

function formatSsd(storage: string) {
  if (/ssd|hdd|nvme/i.test(storage)) return storage;
  return `${storage} SSD`;
}

function fallbackCopy(model: string, brand: string, rows: Row[]): SeoContent {
  const storage = sortStorage(unique(rows.map((r) => r.storage))).map(formatSsd);
  const ram = unique(rows.map((r) => r.ram).filter((v): v is string => !!v));
  const conditions = unique(rows.map((r) => r.condition));
  const from = Math.min(...rows.map((r) => r.price));
  const highlights = [
    ...ram.map((r) => `${r} RAM`),
    storage.length === 1 ? storage[0] : `Available in ${storage.join(", ")}`,
    conditions.length === 1
      ? `${conditions[0]} cosmetic condition – fully functional`
      : `Graded ${conditions.join(", ")} – fully functional`,
    "Battery health certified above 80%",
    "12-month warranty and 90-day free returns",
  ];
  return {
    seo_title: `Refurbished ${model} | From £${Math.floor(from)}`.slice(0, 60),
    meta_description: `Buy a refurbished ${model} from £${Math.floor(from)}. Tested in the UK, 12-month warranty and 90-day free returns.`.slice(0, 155),
    short_description: `A professionally refurbished ${brand} ${model.replace(new RegExp(`^${brand}\\s+`, "i"), "")}${
      ram[0] ? ` with ${ram[0]} RAM` : ""
    }${storage[0] ? ` and ${storage[0]}` : ""}, inspected across 40+ checkpoints and securely data-wiped. Backed by our 12-month warranty and 90-day free returns.`,
    highlights,
  };
}

function validateCopy(value: unknown): SeoContent | null {
  const v = value as SeoContent;
  if (
    !v ||
    typeof v.seo_title !== "string" ||
    typeof v.meta_description !== "string" ||
    typeof v.short_description !== "string" ||
    !Array.isArray(v.highlights) ||
    v.highlights.length < 3
  ) {
    return null;
  }
  return {
    seo_title: v.seo_title.trim().slice(0, 70),
    meta_description: v.meta_description.trim().slice(0, 160),
    short_description: v.short_description.trim(),
    highlights: v.highlights.map((h) => String(h).trim()).filter(Boolean).slice(0, 6),
  };
}

async function generateCopy(anthropic: Anthropic | null, model: string, brand: string, category: string, rows: Row[]) {
  if (!anthropic) return { copy: fallbackCopy(model, brand, rows), source: "template" as const };

  const prices = rows.map((r) => r.price);
  const facts = {
    model,
    brand,
    category,
    storage_options: sortStorage(unique(rows.map((r) => r.storage))).map(formatSsd),
    ram_options: unique(rows.map((r) => r.ram).filter((v): v is string => !!v)),
    colours: unique(rows.map((r) => r.color)),
    conditions: unique(rows.map((r) => r.condition)),
    price_range_gbp: [Math.min(...prices), Math.max(...prices)],
    battery_health_range: [
      Math.min(...rows.map((r) => r.batteryHealth ?? 100)),
      Math.max(...rows.map((r) => r.batteryHealth ?? 0)),
    ],
  };

  try {
    const message = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system:
        "You write product copy for TechStairs (techstairs.co.uk), a UK retailer of professionally refurbished laptops and electronics. " +
        "Use British English spelling and GBP. Every device includes a 12-month warranty, 90-day free returns and a 40+ point inspection. " +
        "Be specific and factual about the model's real specifications; never invent prices, discounts, awards or reviews. " +
        "Do not use the words 'new' or 'brand new' to describe the device itself. Write unique copy – avoid boilerplate.",
      messages: [
        {
          role: "user",
          content: `Write SEO metadata and product copy for this refurbished listing:\n${JSON.stringify(facts, null, 2)}`,
        },
      ],
      output_config: { format: { type: "json_schema", schema: SEO_SCHEMA } },
    });
    const text = message.content.find((b) => b.type === "text");
    const copy = validateCopy(text && "text" in text ? JSON.parse(text.text) : null);
    if (!copy) throw new Error("response did not match the expected schema");
    return { copy, source: "anthropic" as const };
  } catch (error) {
    log.warn(`Anthropic copy generation failed for "${model}" (${describeError(error)}); using template copy.`);
    return { copy: fallbackCopy(model, brand, rows), source: "template" as const };
  }
}

/* ---------------- WooCommerce ---------------- */

class Woo {
  constructor(private api: WooCommerceRestApi) {}

  async get<T>(endpoint: string, params: Record<string, unknown> = {}): Promise<T> {
    return this.request(() => this.api.get(endpoint, params), `GET ${endpoint}`);
  }

  async getAll<T>(endpoint: string, params: Record<string, unknown> = {}): Promise<T[]> {
    const all: T[] = [];
    for (let page = 1; page < 50; page++) {
      const batch = await this.get<T[]>(endpoint, { per_page: 100, ...params, page });
      all.push(...batch);
      if (batch.length < 100) break;
    }
    return all;
  }

  async post<T>(endpoint: string, body: unknown): Promise<T> {
    return this.request(() => this.api.post(endpoint, body), `POST ${endpoint}`);
  }

  async put<T>(endpoint: string, body: unknown): Promise<T> {
    return this.request(() => this.api.put(endpoint, body), `PUT ${endpoint}`);
  }

  private async request<T>(fn: () => Promise<{ data: unknown }>, label: string, attempt = 1): Promise<T> {
    try {
      return (await fn()).data as T;
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response?.status;
      if (attempt < 3 && (!status || status >= 500 || status === 429)) {
        await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
        return this.request(fn, label, attempt + 1);
      }
      throw new Error(`${label} failed – ${describeError(error)}`);
    }
  }
}

const GLOBAL_ATTRIBUTES = [
  { key: "storage", name: "Storage", slug: "storage" },
  { key: "color", name: "Color", slug: "color" },
  { key: "condition", name: "Condition", slug: "condition" },
] as const;

type AttrKey = (typeof GLOBAL_ATTRIBUTES)[number]["key"];

async function ensureAttributes(woo: Woo | null, groups: Map<string, Row[]>) {
  const needed: Record<AttrKey, string[]> = { storage: [], color: [], condition: [] };
  for (const rows of groups.values()) {
    needed.storage.push(...rows.map((r) => r.storage));
    needed.color.push(...rows.map((r) => r.color));
    needed.condition.push(...rows.map((r) => r.condition));
  }

  const ids = {} as Record<AttrKey, number>;
  const existing = woo ? await woo.getAll<WCAttribute>("products/attributes") : [];

  for (const attr of GLOBAL_ATTRIBUTES) {
    const values = unique(needed[attr.key]);
    let found = existing.find(
      (a) => a.slug === `pa_${attr.slug}` || a.name.toLowerCase() === attr.name.toLowerCase() || (attr.key === "color" && a.name.toLowerCase() === "colour"),
    );
    if (!found) {
      if (DRY_RUN || !woo) {
        log.step(`[dry-run] would create global attribute "${attr.name}"`);
        ids[attr.key] = 0;
      } else {
        found = await woo.post<WCAttribute>("products/attributes", {
          name: attr.name,
          slug: attr.slug,
          type: "select",
          order_by: "menu_order",
          has_archives: true,
        });
        log.step(`Created global attribute "${attr.name}" (#${found.id})`);
      }
    }
    if (!found) continue;
    ids[attr.key] = found.id;

    const terms = woo ? await woo.getAll<WCTerm>(`products/attributes/${found.id}/terms`, { hide_empty: false }) : [];
    const missingTerms = values.filter((v) => !terms.some((t) => t.name.toLowerCase() === v.toLowerCase()));
    for (const term of missingTerms) {
      if (DRY_RUN) {
        log.step(`[dry-run] would add term "${term}" to ${attr.name}`);
      } else {
        await woo!.post(`products/attributes/${found.id}/terms`, { name: term });
        log.step(`Added term "${term}" to ${attr.name}`);
      }
    }
  }
  return ids;
}

const categoryCache = new Map<string, number>();
async function ensureCategory(woo: Woo | null, name: string) {
  const key = name.toLowerCase();
  if (categoryCache.has(key)) return categoryCache.get(key)!;
  let id = 0;
  if (woo) {
    const matches = await woo.get<WCCategory[]>("products/categories", { search: name, per_page: 100 });
    const found = matches.find((c) => c.name.toLowerCase() === key || c.slug === slugify(name));
    if (found) id = found.id;
    else if (DRY_RUN) log.step(`[dry-run] would create category "${name}"`);
    else {
      const created = await woo.post<WCCategory>("products/categories", { name, slug: slugify(name) });
      id = created.id;
      log.step(`Created category "${name}" (#${id})`);
    }
  } else {
    log.step(`[offline] category "${name}" would be matched by name or created`);
  }
  categoryCache.set(key, id);
  return id;
}

async function findParent(woo: Woo | null, sku: string, slug: string) {
  if (!woo) return null;
  const bySku = await woo.get<WCProduct[]>("products", { sku, status: "any" });
  if (bySku[0]) return bySku[0];
  const bySlug = await woo.get<WCProduct[]>("products", { slug, status: "any" });
  return bySlug[0] ?? null;
}

/* ---------------- Main ---------------- */

async function main() {
  console.log(`\nTechStairs product upload${DRY_RUN ? " (DRY RUN – nothing will be written)" : ""}`);
  console.log(`CSV: ${path.relative(process.cwd(), CSV_PATH)}\n`);

  const wcUrl = process.env.WC_STORE_URL?.trim() || "https://api.techstairs.co.uk";
  const wcReady = real(process.env.WC_CONSUMER_KEY, "ck_") && real(process.env.WC_CONSUMER_SECRET, "cs_");
  if (!wcReady && !DRY_RUN) {
    console.error("WC_CONSUMER_KEY / WC_CONSUMER_SECRET are missing or placeholders in .env.local. Run with --dry-run to preview.");
    process.exit(1);
  }
  const woo = wcReady
    ? new Woo(
        new WooCommerceRestApi({
          url: wcUrl,
          consumerKey: process.env.WC_CONSUMER_KEY!,
          consumerSecret: process.env.WC_CONSUMER_SECRET!,
          version: "wc/v3",
          queryStringAuth: true,
          timeout: 30_000,
        }),
      )
    : null;
  if (!woo) log.info("WooCommerce keys not set – planning offline (no reads or writes).");

  const aiReady = USE_AI && real(process.env.ANTHROPIC_API_KEY, "sk-ant-");
  const anthropic = aiReady ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) : null;
  log.info(anthropic ? `SEO copy: Anthropic ${MODEL}` : "SEO copy: template fallback (ANTHROPIC_API_KEY not set or --no-ai)");

  const rows = parseInventory(CSV_PATH);
  const groups = groupByModel(rows);
  if (ONLY) for (const model of [...groups.keys()]) if (!model.toLowerCase().includes(ONLY)) groups.delete(model);
  log.info(`Parsed ${rows.length} rows → ${groups.size} variable product(s)\n`);
  if (groups.size === 0) return;

  log.info("Global attributes:");
  const attributeIds = await ensureAttributes(woo, groups);

  const summary = { created: 0, updated: 0, variationsCreated: 0, variationsUpdated: 0, errors: 0 };

  for (const [model, group] of groups) {
    const brand = group[0].brand;
    const category = group[0].category;
    const title = group[0].title || model;
    const slug = slugify(title);
    const parentSku = `TS-${skuPart(model)}`;
    log.info(`\n${title}  [${parentSku}]  /product/${slug}  ${group.length} variation(s)`);

    try {
      const [categoryId, { copy, source }, existing] = await Promise.all([
        ensureCategory(woo, category),
        generateCopy(anthropic, title, brand, category, group),
        findParent(woo, parentSku, slug),
      ]);
      log.step(`Copy (${source}): "${copy.seo_title}"`);

      // Free the target slug if another product already owns it (e.g. legacy eBay import).
      if (woo && !DRY_RUN) {
        const slugOwners = await woo.get<WCProduct[]>("products", { slug, status: "any" });
        for (const owner of slugOwners) {
          if (existing && owner.id === existing.id) continue;
          const legacySlug = `${slug}-legacy-${owner.id}`;
          await woo.put(`products/${owner.id}`, { slug: legacySlug, status: "private" });
          log.warn(`Moved conflicting product #${owner.id} to private slug ${legacySlug}`);
        }
      }

      const images: string[] = [];
      for (const url of unique(group.map((r) => r.imageUrl).filter((u): u is string => !!u))) {
        if (await imageReachable(url)) images.push(url);
        else log.warn(`Image not reachable, skipping: ${url}`);
      }

      const options: Record<AttrKey, string[]> = {
        storage: sortStorage(unique(group.map((r) => r.storage))),
        color: unique(group.map((r) => r.color)),
        condition: CONDITIONS.filter((c) => group.some((r) => r.condition === c)),
      };
      const cheapest = [...group].filter((r) => r.stock > 0).sort((a, b) => a.price - b.price)[0] ?? group[0];
      const attrRef = (key: AttrKey) => {
        const name = GLOBAL_ATTRIBUTES.find((a) => a.key === key)!.name;
        return attributeIds[key] ? { id: attributeIds[key] } : { name };
      };

      const descriptionHtml =
        `<p>${escapeHtml(copy.short_description)}</p>\n<ul>\n${copy.highlights.map((h) => `  <li>${escapeHtml(h)}</li>`).join("\n")}\n</ul>\n` +
        `<p>Every device is inspected across 40+ checkpoints, securely data-wiped and backed by a 12-month warranty and 90-day free returns.</p>`;

      const parentPayload = {
        name: title,
        slug,
        type: "variable",
        status: "publish",
        sku: parentSku,
        short_description: `<p>${escapeHtml(copy.short_description)}</p>`,
        description: descriptionHtml,
        categories: categoryId ? [{ id: categoryId }] : [],
        // Only set images when the CSV provides URLs – an empty array would wipe the Woo gallery.
        ...(images.length ? { images: images.slice(0, 6).map((src) => ({ src })) } : {}),
        attributes: [
          ...GLOBAL_ATTRIBUTES.map((a, position) => ({
            ...attrRef(a.key),
            position,
            visible: true,
            variation: true,
            options: options[a.key],
          })),
          { name: "Brand", position: 3, visible: true, variation: false, options: [brand] },
        ],
        default_attributes: GLOBAL_ATTRIBUTES.map((a) => ({
          ...attrRef(a.key),
          option: cheapest[a.key],
        })),
        meta_data: [
          { key: "ts_brand", value: brand },
          { key: "ts_ram", value: unique(group.map((r) => r.ram).filter((v): v is string => !!v)).join(", ") },
          { key: "ts_seo_title", value: copy.seo_title },
          { key: "ts_meta_description", value: copy.meta_description },
          { key: "ts_highlights", value: JSON.stringify(copy.highlights) },
          { key: "_yoast_wpseo_title", value: copy.seo_title },
          { key: "_yoast_wpseo_metadesc", value: copy.meta_description },
          { key: "rank_math_title", value: copy.seo_title },
          { key: "rank_math_description", value: copy.meta_description },
        ],
      };

      let parentId = existing?.id ?? 0;
      if (DRY_RUN) {
        log.step(`[dry-run] would ${existing ? `update product #${existing.id}` : "create product"} "${model}" (slug: ${slug})`);
        log.step(`[dry-run] options: ${GLOBAL_ATTRIBUTES.map((a) => `${a.name}=${options[a.key].join("/")}`).join("; ")}`);
        log.step(`[dry-run] meta title: ${copy.seo_title}`);
        log.step(`[dry-run] meta description: ${copy.meta_description}`);
        copy.highlights.forEach((h) => log.step(`[dry-run] highlight: ${h}`));
      } else if (existing) {
        await woo!.put(`products/${existing.id}`, parentPayload);
        summary.updated++;
        log.step(`Updated product #${existing.id}`);
      } else {
        const created = await woo!.post<WCProduct>("products", parentPayload);
        parentId = created.id;
        summary.created++;
        log.step(`Created product #${created.id}`);
      }

      const existingVariations =
        woo && parentId ? await woo.getAll<WCVariation>(`products/${parentId}/variations`) : [];
      const toCreate: Record<string, unknown>[] = [];
      const toUpdate: Record<string, unknown>[] = [];

      for (const row of group) {
        const sku = variationSku(parentSku, row);
        const image = row.imageUrl && images.includes(row.imageUrl) ? { src: row.imageUrl } : undefined;
        const batteryText = row.batteryHealth ? `Battery health: ${row.batteryHealth}% of original capacity.` : "";
        const payload = {
          sku,
          regular_price: money(row.price),
          manage_stock: true,
          stock_quantity: row.stock,
          stock_status: row.stock > 0 ? "instock" : "outofstock",
          status: "publish",
          description: `${row.condition} condition. ${batteryText}`.trim(),
          ...(image ? { image } : {}),
          attributes: [
            { ...attrRef("storage"), option: row.storage },
            { ...attrRef("color"), option: row.color },
            { ...attrRef("condition"), option: row.condition },
          ],
          meta_data: [
            { key: "battery_health", value: row.batteryHealth === null ? "" : String(row.batteryHealth) },
            { key: "ts_condition_grade", value: row.condition },
          ],
        };
        const match = existingVariations.find((v) => v.sku === sku);
        if (match) toUpdate.push({ id: match.id, ...payload });
        else toCreate.push(payload);

        if (DRY_RUN) {
          log.step(
            `[dry-run] ${match ? `update variation #${match.id}` : "create variation"} ${sku}  £${money(row.price)}  stock ${row.stock}` +
              `${row.batteryHealth ? `  battery ${row.batteryHealth}%` : ""}`,
          );
        }
      }

      if (!DRY_RUN && woo && parentId) {
        for (let i = 0; i < Math.max(toCreate.length, toUpdate.length); i += 50) {
          const result = await woo.post<BatchResult>(`products/${parentId}/variations/batch`, {
            create: toCreate.slice(i, i + 50),
            update: toUpdate.slice(i, i + 50),
          });
          for (const [kind, items] of [["create", result.create ?? []], ["update", result.update ?? []]] as const) {
            for (const item of items) {
              if (item.error) {
                summary.errors++;
                log.error(`Variation ${kind} failed${item.sku ? ` (${item.sku})` : ""}: ${item.error.message}`);
              } else if (kind === "create") summary.variationsCreated++;
              else summary.variationsUpdated++;
            }
          }
        }
        log.step(`Variations: ${toCreate.length} to create, ${toUpdate.length} to update`);
      }
    } catch (error) {
      summary.errors++;
      log.error(`${model}: ${describeError(error)}`);
    }
  }

  console.log("\nSummary");
  if (DRY_RUN) {
    console.log(`  Dry run complete – ${groups.size} product(s), ${[...groups.values()].flat().length} variation(s) planned. No changes made.`);
  } else {
    console.log(
      `  Products created ${summary.created}, updated ${summary.updated}; variations created ${summary.variationsCreated}, updated ${summary.variationsUpdated}`,
    );
  }
  if (summary.errors) {
    console.log(`  Errors: ${summary.errors}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`\nUpload failed: ${describeError(error)}`);
  process.exit(1);
});
