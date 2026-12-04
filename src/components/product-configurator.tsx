"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BatteryFull,
  BatteryMedium,
  Check,
  Eye,
  Info,
  PackageCheck,
  PackageX,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { batteryNote, discountPercent, formatGBP, swatchFor } from "@/lib/format";
import { GRADING, isCondition } from "@/lib/grading";
import { formatStorageLabel, productSpecChips } from "@/lib/product-specs";
import { ATTRIBUTE_KEYS, ATTRIBUTE_LABELS, type AttributeKey, type Product, type ProductVariation } from "@/lib/types";
import { useCart } from "./cart/cart-provider";
import { FavouriteButton } from "./favourite-button";
import { productGalleryImages } from "@/lib/gallery";
import { ProductGallery } from "./product-gallery";

type Selection = Record<AttributeKey, string>;

function matches(v: ProductVariation, selection: Selection) {
  return ATTRIBUTE_KEYS.every((k) => v.attributes[k] === selection[k]);
}

function initialVariation(product: Product) {
  const inStock = product.variations.filter((v) => v.inStock);
  return [...(inStock.length ? inStock : product.variations)].sort((a, b) => a.price - b.price)[0];
}

/** Closest variation that has `key=value`, preferring in-stock and keeping as many other choices as possible. */
function nearestVariation(product: Product, selection: Selection, key: AttributeKey, value: string) {
  let best: ProductVariation | undefined;
  let bestScore = -Infinity;
  for (const v of product.variations) {
    if (v.attributes[key] !== value) continue;
    let score = v.inStock ? 1000 : 0;
    for (const k of ATTRIBUTE_KEYS) if (k !== key && v.attributes[k] === selection[k]) score += k === "condition" ? 30 : 20;
    score -= v.price / 10_000;
    if (score > bestScore) {
      best = v;
      bestScore = score;
    }
  }
  return best;
}

export function ProductConfigurator({ product }: { product: Product }) {
  const { addItem } = useCart();
  const [selection, setSelection] = useState<Selection>(() => ({ ...initialVariation(product).attributes }));
  const [notice, setNotice] = useState<string | null>(null);
  const gallery = useMemo(() => productGalleryImages(product), [product]);
  const [activeImage, setActiveImage] = useState<string | null>(
    () => initialVariation(product).image ?? gallery[0] ?? null,
  );

  const variation = useMemo(() => product.variations.find((v) => matches(v, selection)) ?? null, [product, selection]);
  const keys = ATTRIBUTE_KEYS.filter(
    (k) => product.attributeOptions[k].length > 1 || (product.attributeOptions[k][0] ?? "Standard") !== "Standard",
  );

  useEffect(() => {
    if (variation?.image) setActiveImage(variation.image);
  }, [variation?.id, variation?.image]);

  const mainImage =
    activeImage && gallery.includes(activeImage) ? activeImage : (variation?.image ?? gallery[0] ?? null);

  const select = (key: AttributeKey, value: string) => {
    const next = { ...selection, [key]: value };
    const exact = product.variations.find((v) => matches(v, next));
    if (exact) {
      setSelection(next);
      setNotice(null);
      return;
    }
    const nearest = nearestVariation(product, selection, key, value);
    if (!nearest) return;
    const changed = ATTRIBUTE_KEYS.filter((k) => k !== key && nearest.attributes[k] !== selection[k]);
    setSelection({ ...nearest.attributes });
    setNotice(
      changed.length
        ? `${value} isn't available with your other choices, so we've switched ${changed
            .map((k) => `${ATTRIBUTE_LABELS[k].toLowerCase()} to ${nearest.attributes[k]}`)
            .join(" and ")}.`
        : null,
    );
  };

  const optionState = (key: AttributeKey, value: string) => {
    const candidate = product.variations.find((v) => matches(v, { ...selection, [key]: value }));
    if (!candidate) return { status: "unavailable" as const, price: null };
    return { status: candidate.inStock ? ("available" as const) : ("soldout" as const), price: candidate.price };
  };

  const alternative =
    variation && !variation.inStock ? nearestVariation(product, selection, "condition", selection.condition) : null;
  const inStockAlternative = alternative?.inStock && alternative.id !== variation?.id ? alternative : null;

  const price = variation?.price ?? null;
  const saving = price !== null ? discountPercent(price, variation?.compareAtPrice) : null;
  const lowStock = variation?.inStock && variation.stockQuantity !== null && variation.stockQuantity <= 3;
  const grade = isCondition(selection.condition) ? GRADING[selection.condition] : null;
  const specs = productSpecChips(product, variation);
  const allSold = !product.variations.some((v) => v.inStock);
  const watchers = product.ebayWatchers ?? 0;

  const addToBasket = () => {
    if (!variation?.inStock) return;
    addItem({
      productId: product.id,
      variationId: variation.id,
      slug: product.slug,
      name: product.name,
      variantLabel: ATTRIBUTE_KEYS.map((k) => variation.attributes[k]).filter((v) => v !== "Standard").join(" · "),
      sku: variation.sku,
      category: product.categorySlug,
      color: variation.attributes.color,
      price: variation.price,
      maxQuantity: Math.max(1, Math.min(5, variation.stockQuantity ?? 5)),
    });
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
      <div className="lg:sticky lg:top-36 lg:self-start">
        <div className="flex gap-3">
          {gallery.length > 1 && (
            <div
              role="listbox"
              aria-label="Product photos"
              className="flex max-h-[min(70vw,28rem)] w-14 shrink-0 flex-col gap-2 overflow-y-auto sm:max-h-[min(50vw,32rem)] sm:w-16 lg:max-h-[32rem]"
            >
              {gallery.map((src, index) => {
                const selected = mainImage === src;
                return (
                  <button
                    key={src}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    aria-label={`Photo ${index + 1} of ${gallery.length}`}
                    onClick={() => setActiveImage(src)}
                    className={`relative aspect-square shrink-0 overflow-hidden rounded-lg border-2 bg-white transition ${
                      selected
                        ? "border-brand-600 ring-2 ring-brand-600/15"
                        : "border-slate-200 hover:border-slate-400"
                    }`}
                  >
                    <Image
                      src={src}
                      alt={`${product.name} photo ${index + 1}`}
                      fill
                      unoptimized
                      sizes="64px"
                      className="object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
          <div className="relative min-w-0 flex-1 aspect-square overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-b from-white to-slate-100">
            <ProductGallery
              images={gallery}
              alt={`${product.name} in ${selection.color}`}
              category={product.categorySlug}
              color={selection.color}
              className="absolute inset-0"
              priority
              sizes="(min-width: 1024px) 45vw, 100vw"
              activeIndex={Math.max(0, gallery.indexOf(mainImage ?? ""))}
              onActiveIndexChange={(index) => setActiveImage(gallery[index] ?? null)}
              enableKeyboard
            />
            <span className="absolute left-4 top-4 z-10 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200">
              {selection.condition} condition
            </span>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-2 rounded-xl bg-brand-50 p-3 font-medium text-brand-900 ring-1 ring-brand-200">
            <RotateCcw className="size-5 shrink-0" aria-hidden /> 90-day free returns
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-blue-50 p-3 font-medium text-blue-900 ring-1 ring-blue-200">
            <ShieldCheck className="size-5 shrink-0" aria-hidden /> 12-month warranty
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">{product.brand}</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            {product.name}
          </h1>
          {specs.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Key specifications">
              {specs.map((spec) => (
                <li
                  key={spec}
                  className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-800 ring-1 ring-slate-200"
                >
                  {spec}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-slate-600">{product.shortDescription}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <FavouriteButton productId={product.id} productName={product.name} variant="inline" />
            {watchers > 0 && !allSold && (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600">
                <Eye className="size-4" aria-hidden />
                {watchers} {watchers === 1 ? "person is" : "people are"} watching this on eBay
              </span>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5" aria-live="polite">
          {allSold && (
            <p className="mb-4 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white">
              <PackageX className="size-5 shrink-0" aria-hidden />
              Sold – this laptop will be restocked. Save it to find it again.
            </p>
          )}
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <span className="font-display text-4xl font-extrabold tracking-tight text-slate-950" data-testid="price">
              {price !== null ? formatGBP(price) : "—"}
            </span>
            {variation?.compareAtPrice && (
              <span className="pb-1 text-sm text-slate-400 line-through">{formatGBP(variation.compareAtPrice)} new</span>
            )}
            {saving !== null && (
              <span className="mb-1 rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-800">
                {saving}% off
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">Incl. VAT where applicable · Free tracked UK delivery</p>

          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex items-start gap-2" data-testid="stock">
              {!variation ? (
                <>
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
                  <span className="text-amber-800">This combination isn&apos;t available. Try another option.</span>
                </>
              ) : variation.inStock ? (
                <>
                  <PackageCheck className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden />
                  <span className="font-medium text-brand-800">
                    {lowStock ? `In stock – only ${variation.stockQuantity} left` : "In stock"} · dispatched next working day
                  </span>
                </>
              ) : (
                <>
                  <PackageX className="mt-0.5 size-4 shrink-0 text-red-600" aria-hidden />
                  <span className="font-medium text-red-700">
                    {allSold ? "Sold – will restock" : "Sold out in this configuration"}
                  </span>
                </>
              )}
            </div>
            {variation && (
              <div className="flex items-start gap-2" data-testid="battery">
                {variation.batteryHealth !== null && variation.batteryHealth < 90 ? (
                  <BatteryMedium className="mt-0.5 size-4 shrink-0 text-blue-600" aria-hidden />
                ) : (
                  <BatteryFull className="mt-0.5 size-4 shrink-0 text-blue-600" aria-hidden />
                )}
                <span className="text-slate-700">{batteryNote(variation.batteryHealth, product.categorySlug)}</span>
              </div>
            )}
            {variation && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Info className="size-4 shrink-0" aria-hidden />
                <span>
                  SKU <span className="font-mono text-slate-700" data-testid="sku">{variation.sku}</span>
                </span>
              </div>
            )}
          </dl>
        </div>

        {notice && (
          <p role="status" className="flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            {notice}
          </p>
        )}

        {keys.map((key) => (
          <fieldset key={key}>
            <legend className="mb-2 flex w-full items-baseline justify-between text-sm font-semibold text-slate-900">
              <span>
                {ATTRIBUTE_LABELS[key]}: <span className="font-normal text-slate-600">{selection[key]}</span>
              </span>
            </legend>
            <div className={`grid gap-2 ${key === "condition" ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-3"}`}>
              {product.attributeOptions[key].map((value) => {
                const { status, price: optionPrice } = optionState(key, value);
                const selected = selection[key] === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => select(key, value)}
                    aria-pressed={selected}
                    data-option={`${key}:${value}`}
                    className={`relative flex flex-col items-start rounded-xl border-2 px-3 py-2.5 text-left transition ${
                      selected
                        ? "border-brand-600 bg-brand-50/60 ring-2 ring-brand-600/10"
                        : "border-slate-200 bg-white hover:border-slate-400"
                    } ${status === "unavailable" && !selected ? "opacity-55" : ""}`}
                  >
                    <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      {key === "color" && (
                        <span
                          className="size-4 rounded-full ring-1 ring-slate-300"
                          style={{ backgroundColor: swatchFor(value) }}
                          aria-hidden
                        />
                      )}
                      {key === "storage"
                        ? (formatStorageLabel(value, product.categorySlug) ?? value)
                        : value}
                    </span>
                    <span
                      className={`text-xs ${
                        status === "available" ? "text-slate-600" : status === "soldout" ? "text-red-600" : "text-slate-400"
                      }`}
                    >
                      {status === "available" && optionPrice !== null
                        ? formatGBP(optionPrice, { whole: true })
                        : status === "soldout"
                          ? "Sold out"
                          : "Unavailable"}
                    </span>
                    {selected && (
                      <Check className="absolute right-2 top-2 size-4 text-brand-600" aria-hidden />
                    )}
                  </button>
                );
              })}
            </div>
            {key === "condition" && grade && (
              <p className="mt-2 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">{selection.condition}:</span> {grade.summary} {grade.screen}.
              </p>
            )}
          </fieldset>
        ))}

        <div className="hidden space-y-3 sm:block">
          <button
            type="button"
            onClick={addToBasket}
            disabled={!variation?.inStock}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-600 py-4 text-base font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
          >
            <ShoppingBag className="size-5" aria-hidden />
            {variation?.inStock ? "Add to basket" : allSold ? "Sold" : "Unavailable"}
          </button>
          {inStockAlternative && (
            <button
              type="button"
              onClick={() => {
                setSelection({ ...inStockAlternative.attributes });
                setNotice(null);
              }}
              className="w-full rounded-full border border-slate-300 py-3 text-sm font-semibold text-slate-800 hover:border-slate-500"
            >
              Switch to {ATTRIBUTE_KEYS.map((k) => inStockAlternative.attributes[k]).join(" · ")} –{" "}
              {formatGBP(inStockAlternative.price)}
            </button>
          )}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-slate-200 bg-white/95 p-3 backdrop-blur sm:hidden">
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-extrabold leading-tight">{price !== null ? formatGBP(price) : "—"}</p>
          <p className="truncate text-xs text-slate-500">
            {ATTRIBUTE_KEYS.map((k) => selection[k]).filter((v) => v !== "Standard").join(" · ")}
          </p>
        </div>
        <button
          type="button"
          onClick={addToBasket}
          disabled={!variation?.inStock}
          className="flex items-center gap-2 rounded-full bg-brand-600 px-5 py-3 text-sm font-semibold text-white disabled:bg-slate-300"
        >
          <ShoppingBag className="size-4" aria-hidden />
          {variation?.inStock ? "Add to basket" : allSold ? "Sold" : "Unavailable"}
        </button>
      </div>
    </div>
  );
}
