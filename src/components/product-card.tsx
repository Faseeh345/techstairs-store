import Link from "next/link";
import { Eye, ShieldCheck } from "lucide-react";
import { discountPercent, formatGBP } from "@/lib/format";
import { productSpecChips } from "@/lib/product-specs";
import type { Product } from "@/lib/types";
import { productGalleryImages } from "@/lib/gallery";
import { FavouriteButton } from "./favourite-button";
import { ProductGallery } from "./product-gallery";

export function cheapestVariation(product: Product) {
  const inStock = product.variations.filter((v) => v.inStock);
  return [...(inStock.length ? inStock : product.variations)].sort((a, b) => a.price - b.price)[0];
}

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const variation = cheapestVariation(product);
  const soldOut = !product.variations.some((v) => v.inStock);
  const specs = productSpecChips(product, variation);
  const images = productGalleryImages(product, variation?.image);
  const saving = variation ? discountPercent(variation.price, variation.compareAtPrice) : null;

  return (
    <Link
      href={`/product/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg hover:shadow-slate-200/70"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-b from-slate-50 to-slate-100/60">
        <ProductGallery
          images={images}
          alt={product.name}
          category={product.categorySlug}
          color={variation?.attributes.color}
          className="absolute inset-0"
          priority={priority}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
        />
        {soldOut ? (
          <span className="absolute left-3 top-3 z-10 rounded-full bg-slate-900 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-white">
            Sold
          </span>
        ) : (
          saving !== null &&
          saving > 0 && (
            <span className="absolute left-3 top-3 z-10 rounded-full bg-brand-600 px-2.5 py-1 text-xs font-bold text-white">
              Save {saving}%
            </span>
          )
        )}
        <FavouriteButton
          productId={product.id}
          productName={product.name}
          className="absolute right-3 top-3 z-20"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{product.brand}</span>
        <h3 className="font-display text-base font-bold leading-snug text-slate-950 group-hover:text-brand-700">
          {product.name}
        </h3>
        {specs.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5" aria-label="Key specifications">
            {specs.map((spec) => (
              <span
                key={spec}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
              >
                {spec}
              </span>
            ))}
          </div>
        )}
        {soldOut ? (
          <p className="text-xs font-semibold text-amber-700">Sold – will restock</p>
        ) : (
          product.ebayWatchers !== null &&
          product.ebayWatchers !== undefined &&
          product.ebayWatchers > 0 && (
            <p className="flex items-center gap-1 text-xs font-medium text-slate-500">
              <Eye className="size-3.5" aria-hidden />
              {product.ebayWatchers} watching on eBay
            </p>
          )
        )}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div>
            <span className="block text-xs text-slate-500">From</span>
            <span className="font-display text-xl font-extrabold text-slate-950">
              {formatGBP(product.priceRange.min, { whole: true })}
            </span>
            {variation?.compareAtPrice && (
              <span className="ml-2 text-xs text-slate-400 line-through">
                {formatGBP(variation.compareAtPrice, { whole: true })} new
              </span>
            )}
          </div>
          <span className="flex items-center gap-1 text-[11px] font-medium text-blue-700">
            <ShieldCheck className="size-3.5" aria-hidden /> 12-mo warranty
          </span>
        </div>
      </div>
    </Link>
  );
}
