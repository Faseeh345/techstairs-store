import { SITE_URL } from "@/lib/env";
import { getProducts } from "@/lib/woocommerce";

export const dynamic = "force-dynamic";

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function urlEntry(loc: string, changefreq: string, priority: string) {
  return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`;
}

export async function GET() {
  let productUrls: string[] = [];
  try {
    const products = await getProducts();
    productUrls = products.map((p) => `${SITE_URL}/product/${p.slug}`);
  } catch (error) {
    console.error("[sitemap] failed to load products", error);
  }

  const urls = [
    urlEntry(SITE_URL, "daily", "1.0"),
    urlEntry(`${SITE_URL}/returns`, "monthly", "0.6"),
    urlEntry(`${SITE_URL}/terms`, "monthly", "0.5"),
    ...productUrls.map((loc) => urlEntry(loc, "daily", "0.8")),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;

  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
