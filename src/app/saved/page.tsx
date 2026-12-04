import type { Metadata } from "next";
import { SavedProducts } from "@/components/saved-products";
import { getCatalog } from "@/lib/woocommerce";

export const metadata: Metadata = {
  title: "Saved laptops",
  description: "Laptops you have saved at TechStairs.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/saved" },
};

export default async function SavedPage() {
  const catalog = await getCatalog();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-950">Saved laptops</h1>
      <p className="mt-2 text-slate-600">Your favourites are kept in this browser.</p>
      <div className="mt-8">
        <SavedProducts products={catalog.products} />
      </div>
    </div>
  );
}
