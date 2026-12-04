"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useFavourites } from "@/lib/favourites";
import type { Product } from "@/lib/types";
import { ProductCard } from "./product-card";

export function SavedProducts({ products }: { products: Product[] }) {
  const { ids } = useFavourites();
  const saved = products.filter((product) => ids.includes(product.id));

  if (saved.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <Heart className="mx-auto size-8 text-slate-400" aria-hidden />
        <p className="mt-3 font-semibold text-slate-900">You haven&apos;t saved any laptops yet</p>
        <p className="mt-1 text-sm text-slate-500">
          Tap the heart on a laptop to save it here, including ones that are sold and will be restocked.
        </p>
        <Link
          href="/#shop"
          className="mt-5 inline-flex rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Browse laptops
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {saved.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
