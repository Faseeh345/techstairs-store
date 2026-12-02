import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  BatteryFull,
  CheckCircle2,
  Headphones,
  Laptop,
  Leaf,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Tablet,
} from "lucide-react";
import { CatalogGrid, CatalogGridView } from "@/components/catalog-grid";
import { cheapestVariation } from "@/components/product-card";
import { ProductGallery } from "@/components/product-gallery";
import { productGalleryImages } from "@/lib/gallery";
import { DeviceArt } from "@/components/device-art";
import { TrustBadgeRow } from "@/components/trust-badges";
import { discountPercent, formatGBP } from "@/lib/format";
import { CONDITIONS, GRADING } from "@/lib/grading";
import { getCatalog } from "@/lib/woocommerce";

export const metadata: Metadata = {
  title: { absolute: "TechStairs – Refurbished Laptops & Phones | 12-Month Warranty" },
  description:
    "Shop UK-refurbished laptops and phones with a 12-month warranty and 90-day free returns. Every device is tested across 40+ checkpoints and securely data-wiped.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "TechStairs – Refurbished Laptops & Phones | 12-Month Warranty",
    description:
      "Shop UK-refurbished laptops and phones with a 12-month warranty and 90-day free returns.",
    url: "/",
  },
};

const CATEGORY_TILES = [
  { slug: "laptops", name: "Laptops", blurb: "MacBook, ThinkPad, XPS", icon: Laptop },
  { slug: "smartphones", name: "Smartphones", blurb: "iPhone, Galaxy, Pixel", icon: Smartphone },
  { slug: "tablets", name: "Tablets", blurb: "iPad & Android tablets", icon: Tablet },
  { slug: "accessories", name: "Accessories", blurb: "Audio, chargers & more", icon: Headphones },
];

const GRADE_STYLES: Record<string, string> = {
  brand: "bg-brand-50 text-brand-800 ring-brand-200",
  blue: "bg-blue-50 text-blue-800 ring-blue-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
};

export default async function HomePage() {
  const catalog = await getCatalog();
  const minLaptopPrice = Math.min(
    ...catalog.products.filter((p) => p.categorySlug === "laptops").map((p) => p.priceRange.min),
  );
  // Hero spotlight: a live, in-stock laptop with photos (featured listings first).
  const topPick = catalog.products
    .filter((p) => p.categorySlug === "laptops" && p.images.length > 0 && p.variations.some((v) => v.inStock))
    .sort((a, b) => Number(b.featured) - Number(a.featured))[0];
  const topPickVariation = topPick ? cheapestVariation(topPick) : undefined;
  const topPickOffer = topPickVariation
    ? discountPercent(topPickVariation.price, topPickVariation.compareAtPrice)
    : null;

  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(11,42,111,0.10),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(168,173,184,0.18),transparent_50%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 md:py-20 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800 ring-1 ring-brand-200">
              <CheckCircle2 className="size-4" aria-hidden /> Tested across 40+ checkpoints in the UK
            </span>
            <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
              Professionally refurbished laptops.{" "}
              <span className="text-brand-600">Up to 50% less</span> than new.
            </h1>
            <p className="max-w-xl text-lg text-slate-600">
              Premium MacBooks, ThinkPads and more – inspected, data-wiped and graded by technicians, then backed by a
              12-month warranty and 90 days to change your mind.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/?category=laptops#shop"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition hover:bg-brand-700"
              >
                Shop laptops{Number.isFinite(minLaptopPrice) ? ` from ${formatGBP(minLaptopPrice, { whole: true })}` : ""}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="#grading"
                className="inline-flex items-center justify-center rounded-full border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition hover:border-slate-500"
              >
                How our grading works
              </Link>
            </div>
            <dl className="grid max-w-lg grid-cols-3 gap-4 pt-2">
              {[
                ["90 days", "free returns"],
                ["12 months", "warranty"],
                ["80%+", "battery health"],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="font-display text-xl font-extrabold text-slate-950 sm:text-2xl">{value}</dt>
                  <dd className="text-xs text-slate-500 sm:text-sm">{label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-6 shadow-xl shadow-slate-200/60">
              {topPick && topPickVariation ? (
                <Link href={`/product/${topPick.slug}`} className="block">
                  <div className="relative aspect-[4/3] w-full overflow-hidden">
                    <ProductGallery
                      images={productGalleryImages(topPick, topPickVariation.image)}
                      alt={topPick.name}
                      category={topPick.categorySlug}
                      color={topPickVariation.attributes.color}
                      className="absolute inset-0"
                      priority
                      sizes="(min-width: 1024px) 40vw, 100vw"
                    />
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Today&apos;s top pick</p>
                      <p className="truncate font-display font-bold text-slate-950">{topPick.name}</p>
                      <p className="text-sm text-slate-600">
                        {formatGBP(topPickVariation.price, { whole: true })}
                        {topPickVariation.compareAtPrice ? (
                          <span className="ml-2 text-slate-400 line-through">
                            {formatGBP(topPickVariation.compareAtPrice, { whole: true })} new
                          </span>
                        ) : (
                          ` · ${topPickVariation.attributes.condition}`
                        )}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-brand-600 px-3 py-1 text-sm font-bold text-white">
                      {topPickOffer ? `${topPickOffer}% off` : topPickVariation.attributes.condition}
                    </span>
                  </div>
                </Link>
              ) : (
                <DeviceArt category="laptops" color="Silver" className="w-full" label="Refurbished laptop" />
              )}
            </div>
            <div className="absolute -left-3 top-8 hidden rounded-2xl bg-white px-4 py-3 shadow-lg ring-1 ring-slate-200 sm:block">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <BatteryFull className="size-5 text-brand-600" aria-hidden /> 96% battery health
              </p>
            </div>
            <div className="absolute -right-3 bottom-24 hidden rounded-2xl bg-slate-950 px-4 py-3 text-white shadow-lg sm:block">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck className="size-5 text-brand-400" aria-hidden /> 12-month warranty
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8">
        <TrustBadgeRow />
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8" aria-labelledby="categories-heading">
        <h2 id="categories-heading" className="sr-only">
          Shop by category
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {CATEGORY_TILES.map(({ slug, name, blurb, icon: Icon }) => (
            <Link
              key={slug}
              href={`/?category=${slug}#shop`}
              className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-brand-400 hover:shadow-md"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 transition group-hover:bg-brand-600 group-hover:text-white">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block font-display font-bold text-slate-950">{name}</span>
                <span className="block truncate text-xs text-slate-500">{blurb}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section id="shop" className="mx-auto max-w-7xl px-4 py-10" aria-labelledby="deals-heading">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="deals-heading" className="font-display text-3xl font-extrabold tracking-tight text-slate-950">
              Featured deals
            </h2>
            <p className="text-slate-600">Graded, tested and ready to ship from our UK workshop.</p>
          </div>
          {catalog.source === "demo" && (
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
              Showing demo catalogue – connect WooCommerce to go live
            </span>
          )}
        </div>
        <Suspense fallback={<CatalogGridView products={catalog.products} categories={catalog.categories} active="all" />}>
          <CatalogGrid products={catalog.products} categories={catalog.categories} />
        </Suspense>
      </section>

      <section id="grading" className="border-y border-slate-200 bg-white" aria-labelledby="grading-heading">
        <div className="mx-auto max-w-7xl px-4 py-16">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">Transparent grading</p>
            <h2 id="grading-heading" className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-950">
              How our grading works
            </h2>
            <p className="mt-3 text-slate-600">
              Grades describe cosmetic condition only. Every device – whatever its grade – is 100% functional, passes the
              same 40+ point inspection and comes with the same 12-month warranty.
            </p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {CONDITIONS.map((grade) => {
              const info = GRADING[grade];
              return (
                <article key={grade} className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50 p-6">
                  <span className={`w-fit rounded-full px-3 py-1 text-sm font-bold ring-1 ${GRADE_STYLES[info.tone]}`}>
                    {grade}
                  </span>
                  <p className="mt-4 font-display text-lg font-bold text-slate-950">{info.summary}</p>
                  <ul className="mt-4 space-y-2 text-sm text-slate-600">
                    {[info.screen, info.body, info.battery, "Fully functional, data-wiped, 12-month warranty"].map((line) => (
                      <li key={line} className="flex gap-2">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden />
                        {line}
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16" aria-labelledby="guarantee-heading">
        <h2 id="guarantee-heading" className="font-display text-3xl font-extrabold tracking-tight text-slate-950">
          Our guarantees, as standard
        </h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <article className="rounded-2xl bg-brand-600 p-6 text-white">
            <RotateCcw className="size-8" aria-hidden />
            <h3 className="mt-4 font-display text-xl font-bold">90-day free returns</h3>
            <p className="mt-2 text-brand-50">
              Three months to make sure it&apos;s right – far beyond the 14 days the law requires. Free prepaid label, full
              refund.
            </p>
            <Link href="/returns" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4">
              Read the returns policy <ArrowRight className="size-4" aria-hidden />
            </Link>
          </article>
          <article className="rounded-2xl bg-blue-700 p-6 text-white">
            <ShieldCheck className="size-8" aria-hidden />
            <h3 className="mt-4 font-display text-xl font-bold">12-month warranty</h3>
            <p className="mt-2 text-blue-50">
              If anything develops a fault in the first year we&apos;ll repair, replace or refund it. Batteries included.
            </p>
            <Link href="/terms#warranty" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4">
              Warranty terms <ArrowRight className="size-4" aria-hidden />
            </Link>
          </article>
          <article className="rounded-2xl bg-slate-950 p-6 text-white">
            <Leaf className="size-8 text-brand-400" aria-hidden />
            <h3 className="mt-4 font-display text-xl font-bold">Better for the planet</h3>
            <p className="mt-2 text-slate-300">
              Choosing refurbished keeps devices in use and avoids most of the carbon emitted making a new one.
            </p>
          </article>
        </div>
      </section>
    </>
  );
}
