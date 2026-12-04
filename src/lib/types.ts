export type AttributeKey = "storage" | "color" | "condition";

export const ATTRIBUTE_KEYS: AttributeKey[] = ["storage", "color", "condition"];

export const ATTRIBUTE_LABELS: Record<AttributeKey, string> = {
  storage: "SSD / Storage",
  color: "Colour",
  condition: "Condition",
};

export type CategorySlug = "laptops" | "smartphones" | "tablets" | "accessories";

export interface Category {
  id: number;
  slug: string;
  name: string;
  count: number;
}

export interface ProductVariation {
  id: number;
  sku: string;
  price: number;
  /** Price of the equivalent device bought new, used for the savings badge. */
  compareAtPrice: number | null;
  stockQuantity: number | null;
  inStock: boolean;
  attributes: Record<AttributeKey, string>;
  batteryHealth: number | null;
  image: string | null;
}

export interface Product {
  id: number;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  categorySlug: string;
  categoryName: string;
  shortDescription: string;
  description: string[];
  highlights: string[];
  /** e.g. "8GB" or "16GB" – from Woo meta, attributes, or parsed copy. */
  ram: string | null;
  seoTitle: string | null;
  images: string[];
  attributeOptions: Record<AttributeKey, string[]>;
  variations: ProductVariation[];
  priceRange: { min: number; max: number };
  featured: boolean;
  /** eBay listing id for the same laptop, when it is also sold on the TechStairs eBay store. */
  ebayItemId?: string | null;
  /** How many eBay members are watching the matching eBay listing (synced from eBay). */
  ebayWatchers?: number | null;
}

export interface Catalog {
  source: "woocommerce" | "demo";
  categories: Category[];
  products: Product[];
}

export interface CartLineInput {
  productId: number;
  variationId: number;
  quantity: number;
}

export interface PricedLine extends CartLineInput {
  name: string;
  sku: string;
  variantLabel: string;
  unitPrice: number;
  lineTotal: number;
}
