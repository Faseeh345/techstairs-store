"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useFavourites } from "@/lib/favourites";

export function SavedLink() {
  const { count } = useFavourites();
  return (
    <Link
      href="/saved"
      className="relative flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-slate-400"
      aria-label={`Saved items, ${count}`}
    >
      <Heart className={`size-4 ${count ? "fill-rose-500 text-rose-500" : ""}`} aria-hidden />
      <span className="hidden sm:inline">Saved</span>
      {count > 0 && (
        <span className="grid min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-xs text-white">{count}</span>
      )}
    </Link>
  );
}
