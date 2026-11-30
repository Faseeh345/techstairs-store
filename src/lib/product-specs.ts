import type { Product, ProductVariation } from "./types";

/** Normalize storage for shoppers, e.g. "256GB" → "256GB SSD" on laptops/tablets. */
export function formatStorageLabel(storage: string | null | undefined, categorySlug: string): string | null {
  if (!storage || storage === "Standard") return null;
  if (/ssd|hdd|nvme/i.test(storage)) return storage;
  if (categorySlug === "laptops" || categorySlug === "tablets") return `${storage} SSD`;
  return storage;
}

/** Pull a RAM size from product copy / titles when Woo meta is missing. */
export function parseRam(...texts: Array<string | null | undefined>): string | null {
  for (const text of texts) {
    if (!text) continue;
    const patterns = [
      /(\d+)\s*GB\s*(?:RAM|memory|unified memory)/i,
      /(\d+)\s*GB\s*\/\s*\d+\s*(?:GB\s*)?(?:SSD|HDD)/i,
      /(\d+)GB\/\d+\s*(?:GB\s*)?(?:SSD|HDD)/i,
      /(?:RAM|memory)[:\s]+(\d+)\s*GB/i,
    ];
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match?.[1]) return `${match[1]}GB`;
    }
  }
  return null;
}

export function formatRamLabel(ram: string | null | undefined): string | null {
  if (!ram) return null;
  const cleaned = ram.trim();
  if (!cleaned || cleaned === "Standard") return null;
  return /ram/i.test(cleaned) ? cleaned : `${cleaned} RAM`;
}

/** Spec chips shown on cards and PDPs: RAM, SSD, condition. */
export function productSpecChips(
  product: Product,
  variation?: ProductVariation | null,
): string[] {
  const attrs = variation?.attributes;
  const storage =
    formatStorageLabel(attrs?.storage ?? product.attributeOptions.storage[0], product.categorySlug) ??
    null;
  const condition = attrs?.condition ?? product.attributeOptions.condition[0] ?? null;
  const ram = formatRamLabel(product.ram);

  const chips: string[] = [];
  if (ram) chips.push(ram);
  if (storage) chips.push(storage);
  if (condition && condition !== "Standard") chips.push(condition);
  return chips;
}

/** Fallback highlights when WooCommerce `ts_highlights` is empty. */
export function defaultHighlights(product: {
  ram: string | null;
  categorySlug: string;
  attributeOptions: Product["attributeOptions"];
  variations: ProductVariation[];
}): string[] {
  const storageOptions = product.attributeOptions.storage
    .map((s) => formatStorageLabel(s, product.categorySlug))
    .filter((s): s is string => !!s);
  const conditions = product.attributeOptions.condition.filter((c) => c !== "Standard");
  const ram = formatRamLabel(product.ram);
  const bullets: string[] = [];
  if (ram) bullets.push(ram);
  if (storageOptions.length === 1) bullets.push(storageOptions[0]);
  else if (storageOptions.length > 1) bullets.push(`Storage options: ${storageOptions.join(", ")}`);
  if (conditions.length === 1) bullets.push(`${conditions[0]} cosmetic condition – fully functional`);
  else if (conditions.length > 1) bullets.push(`Graded ${conditions.join(", ")} – fully functional`);
  bullets.push("12-month warranty and 90-day free returns");
  return bullets;
}
