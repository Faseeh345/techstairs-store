import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { CheckCircle2, ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/product-card";
import { ProductConfigurator } from "@/components/product-configurator";
import { SITE_URL } from "@/lib/env";
import { getProductBySlug, getProducts } from "@/lib/woocommerce";
import type { Product } from "@/lib/types";

export async function generateStaticParams() {
  const products = await getProducts();
  return products.map((p) => ({ slug: p.slug }));
}

/** Allow product URLs that were not known at build time (new WooCommerce listings). */
export const dynamicParams = true;

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found" };
  const title = product.seoTitle ?? `Refurbished ${product.name} – from £${Math.floor(product.priceRange.min)}`;
  return {
    title: { absolute: product.seoTitle ?? `${title} | TechStairs` },
    description: product.shortDescription,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: { title, description: product.shortDescription, images: product.images.slice(0, 1) },
  };
}

function productJsonLd(product: Product) {
  const url = `${SITE_URL}/product/${product.slug}`;
  const prices = product.variations.map((v) => v.price);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.shortDescription,
    sku: product.sku,
    brand: { "@type": "Brand", name: product.brand },
    category: product.categoryName,
    url,
    ...(product.images.length ? { image: product.images } : {}),
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "GBP",
      lowPrice: Math.min(...prices).toFixed(2),
      highPrice: Math.max(...prices).toFixed(2),
      offerCount: product.variations.length,
      availability: product.variations.some((v) => v.inStock)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      offers: product.variations.map((v) => ({
        "@type": "Offer",
        sku: v.sku,
        name: `${product.name} – ${v.attributes.storage}, ${v.attributes.color}, ${v.attributes.condition}`,
        price: v.price.toFixed(2),
        priceCurrency: "GBP",
        itemCondition: "https://schema.org/RefurbishedCondition",
        availability: v.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        url,
        seller: { "@type": "Organization", name: "TechStairs" },
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: "GB",
          returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
          merchantReturnDays: 90,
          returnFees: "https://schema.org/FreeReturn",
          returnMethod: "https://schema.org/ReturnByMail",
        },
        shippingDetails: {
          "@type": "OfferShippingDetails",
          shippingRate: { "@type": "MonetaryAmount", value: "0", currency: "GBP" },
          shippingDestination: { "@type": "DefinedRegion", addressCountry: "GB" },
        },
      })),
    },
  };
}

async function ProductDetails({ params }: Pick<PageProps<"/product/[slug]">, "params">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  // Canonicalise eBay-style long slugs onto the shorter uploaded product slug.
  if (product.slug !== slug) redirect(`/product/${product.slug}`);

  const related = (await getProducts(product.categorySlug)).filter((p) => p.id !== product.id).slice(0, 4);
  const jsonLd = JSON.stringify(productJsonLd(product)).replace(/</g, "\\u003c");

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1 text-sm text-slate-500">
        <Link href="/" className="hover:text-slate-900">Home</Link>
        <ChevronRight className="size-4" aria-hidden />
        <Link href={`/?category=${product.categorySlug}#shop`} className="hover:text-slate-900">
          {product.categoryName}
        </Link>
        <ChevronRight className="size-4" aria-hidden />
        <span className="truncate text-slate-800">{product.name}</span>
      </nav>

      <ProductConfigurator product={product} />

      <section className="mt-16 grid gap-8 lg:grid-cols-2">
        {product.highlights.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-xl font-bold text-slate-950">Highlights</h2>
            <ul className="mt-4 space-y-3">
              {product.highlights.map((h) => (
                <li key={h} className="flex gap-3 text-slate-700">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden />
                  {h}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-xl font-bold text-slate-950">What&apos;s included</h2>
          <div className="mt-4 space-y-3 text-slate-700">
            {product.description.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p>
              Every device is inspected by a technician, securely data-wiped and covered by our{" "}
              <Link href="/terms#warranty" className="font-medium text-emerald-700 underline">12-month warranty</Link> and{" "}
              <Link href="/returns" className="font-medium text-emerald-700 underline">90-day free returns</Link>.
            </p>
          </div>
        </div>
      </section>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 font-display text-2xl font-extrabold text-slate-950">More {product.categoryName.toLowerCase()}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function ProductSkeleton() {
  return (
    <div className="grid animate-pulse gap-8 lg:grid-cols-2">
      <div className="aspect-square rounded-3xl bg-slate-200" />
      <div className="space-y-4">
        <div className="h-4 w-24 rounded bg-slate-200" />
        <div className="h-10 w-3/4 rounded bg-slate-200" />
        <div className="h-32 rounded-2xl bg-slate-200" />
        <div className="h-24 rounded-2xl bg-slate-200" />
      </div>
    </div>
  );
}

export default function ProductPage(props: PageProps<"/product/[slug]">) {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:pb-10">
      <Suspense fallback={<ProductSkeleton />}>
        <ProductDetails params={props.params} />
      </Suspense>
    </div>
  );
}
