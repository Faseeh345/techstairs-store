import type { Product } from "./types";

export function productGalleryImages(product: Product, preferred?: string | null) {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (src?: string | null) => {
    if (!src || seen.has(src)) return;
    seen.add(src);
    out.push(src);
  };
  push(preferred);
  for (const src of product.images) push(src);
  for (const variation of product.variations) push(variation.image);
  return out;
}
