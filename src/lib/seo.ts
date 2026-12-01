import { formatStorageLabel, formatRamLabel } from "./product-specs";
import type { Product } from "./types";
import { SITE_URL } from "./env";

const TITLE_MAX = 60;
const DESCRIPTION_MAX = 155;

export function truncateAtWord(text: string, max: number) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= max) return cleaned;
  const sliced = cleaned.slice(0, max - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

/** Short model label for titles – drop noisy listing suffixes after | or Grade. */
export function shortProductLabel(product: Product) {
  const raw = product.name
    .split("|")[0]
    .replace(/\s+Grade\s+[A-Z].*$/i, "")
    .replace(/\s+Original Charger.*$/i, "")
    .replace(/\s+Box Packed.*$/i, "")
    .trim();
  return raw || product.name;
}

export function productPageTitle(product: Product) {
  if (product.seoTitle && product.seoTitle.length <= TITLE_MAX + 12) {
    return product.seoTitle.includes("TechStairs") ? product.seoTitle : `${product.seoTitle} | TechStairs`;
  }

  const ram = formatRamLabel(product.ram)?.replace(/ RAM$/i, "");
  const storage = formatStorageLabel(product.attributeOptions.storage[0], product.categorySlug);
  const specs = [ram, storage].filter(Boolean).join(" ");
  const core = truncateAtWord(
    `Refurbished ${shortProductLabel(product)}${specs ? ` ${specs}` : ""}`,
    TITLE_MAX - 14,
  );
  return `${core} | TechStairs`;
}

export function productMetaDescription(product: Product) {
  const price = Math.floor(product.priceRange.min);
  const highlight = product.highlights[0];
  const base =
    highlight ||
    product.shortDescription ||
    `Buy a refurbished ${shortProductLabel(product)} from TechStairs.`;
  const suffix = ` From £${price}. 12-month warranty and 90-day free UK returns.`;
  const room = DESCRIPTION_MAX - suffix.length;
  return `${truncateAtWord(base, Math.max(60, room))}${suffix}`;
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "TechStairs",
    url: SITE_URL,
    logo: `${SITE_URL}/techstairs-logo.jpg`,
    email: "contact@techstairs.co.uk",
    telephone: "+447342818122",
    address: {
      "@type": "PostalAddress",
      addressCountry: "GB",
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      email: "contact@techstairs.co.uk",
      telephone: "+447342818122",
      areaServed: "GB",
      availableLanguage: "English",
    },
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "TechStairs",
    url: SITE_URL,
    inLanguage: "en-GB",
    publisher: { "@type": "Organization", name: "TechStairs", url: SITE_URL },
  };
}

export function breadcrumbJsonLd(product: Product) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: product.categoryName,
        item: `${SITE_URL}/?category=${product.categorySlug}#shop`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.name,
        item: `${SITE_URL}/product/${product.slug}`,
      },
    ],
  };
}

export function toJsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
