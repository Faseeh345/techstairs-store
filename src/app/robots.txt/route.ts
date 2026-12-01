import { SITE_URL } from "@/lib/env";

export const dynamic = "force-dynamic";

export function GET() {
  const body = `User-agent: *
Allow: /
Disallow: /checkout
Disallow: /checkout/
Disallow: /api/
Disallow: /api

Sitemap: ${SITE_URL}/sitemap.xml
Host: ${SITE_URL}
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
