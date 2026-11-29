"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Headphones, Laptop, LayoutGrid, Smartphone, Tablet } from "lucide-react";
import type { Category, Product } from "@/lib/types";
import { ProductCard } from "./product-card";

const ICONS: Record<string, typeof Laptop> = {
  laptops: Laptop,
  smartphones: Smartphone,
  tablets: Tablet,
  accessories: Headphones,
};

interface CatalogGridProps {
  products: Product[];
  categories: Category[];
}

export function CatalogGridView({
  products,
  categories,
  active,
  onSelect,
}: CatalogGridProps & { active: string; onSelect?: (slug: string) => void }) {
  const visible = active === "all" ? products : products.filter((p) => p.categorySlug === active);
  const chips = [{ slug: "all", name: "All deals" }, ...categories];

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="Filter by category" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {chips.map((c) => {
          const Icon = ICONS[c.slug] ?? LayoutGrid;
          const selected = c.slug === active;
          return (
            <button
              key={c.slug}
              role="tab"
              aria-selected={selected}
              onClick={() => onSelect?.(c.slug)}
              className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                selected
                  ? "border-slate-950 bg-slate-950 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
              }`}
            >
              <Icon className="size-4" aria-hidden />
              {c.name}
            </button>
          );
        })}
      </div>
      {visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          New stock in this category is being graded right now – check back soon.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {visible.map((p, i) => (
            <ProductCard key={p.id} product={p} priority={i < 4} />
          ))}
        </div>
      )}
    </div>
  );
}

export function CatalogGrid(props: CatalogGridProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const requested = searchParams.get("category") ?? "all";
  const active = requested === "all" || props.categories.some((c) => c.slug === requested) ? requested : "all";

  const onSelect = (slug: string) => {
    const query = slug === "all" ? "" : `?category=${slug}`;
    router.replace(`${pathname}${query}#shop`, { scroll: false });
  };

  return <CatalogGridView {...props} active={active} onSelect={onSelect} />;
}
