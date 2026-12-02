import { SITE_URL } from "@/lib/env";
import { getProducts } from "@/lib/woocommerce";
import { formatStorageLabel } from "@/lib/product-specs";
import type { Product, ProductVariation } from "@/lib/types";

export const dynamic = "force-dynamic";

const GOOGLE_CATEGORY = "Electronics > Computers > Laptops";

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function tag(name: string, value: string | number) {
  return `      <g:${name}>${escapeXml(String(value))}</g:${name}>`;
}

function itemTitle(product: Product, variation: ProductVariation, hasVariants: boolean) {
  if (!hasVariants) return product.name;
  const storage = formatStorageLabel(variation.attributes.storage, product.categorySlug);
  return storage ? `${product.name} - ${storage}` : product.name;
}

function itemXml(product: Product, variation: ProductVariation, hasVariants: boolean) {
  const id = variation.sku || `${product.id}-${variation.id}`;
  const link = `${SITE_URL}/product/${product.slug}`;
  const image = variation.image ?? product.images[0];
  const additional = product.images.filter((src) => src !== image).slice(0, 10);
  const description = (product.shortDescription || product.description.join(" ") || product.name)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 5000);

  const lines = [
    tag("id", id),
    `      <g:item_group_id>${product.id}</g:item_group_id>`,
    tag("title", itemTitle(product, variation, hasVariants).slice(0, 150)),
    tag("description", description),
    tag("link", link),
    image ? tag("image_link", image) : "",
    ...additional.map((src) => tag("additional_image_link", src)),
    tag("availability", variation.inStock ? "in_stock" : "out_of_stock"),
    tag(
      "price",
      `${(variation.compareAtPrice && variation.compareAtPrice > variation.price
        ? variation.compareAtPrice
        : variation.price
      ).toFixed(2)} GBP`,
    ),
    variation.compareAtPrice && variation.compareAtPrice > variation.price
      ? tag("sale_price", `${variation.price.toFixed(2)} GBP`)
      : "",
    tag("condition", "refurbished"),
    tag("brand", product.brand || "TechStairs"),
    tag("google_product_category", GOOGLE_CATEGORY),
    tag("identifier_exists", "no"),
  ].filter(Boolean);

  return `    <item>\n${lines.join("\n")}\n    </item>`;
}

export async function GET() {
  let items: string[] = [];
  try {
    const products = await getProducts();
    items = products.flatMap((product) => {
      const priced = product.variations.filter((v) => v.price > 0);
      const hasVariants = priced.length > 1;
      return priced.map((v) => itemXml(product, v, hasVariants));
    });
  } catch (error) {
    console.error("[merchant-feed] failed to load products", error);
  }

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>TechStairs</title>
    <link>${escapeXml(SITE_URL)}</link>
    <description>Refurbished laptops, phones and tablets from TechStairs</description>
${items.join("\n")}
  </channel>
</rss>
`;

  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
