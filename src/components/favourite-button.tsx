"use client";

import { Heart } from "lucide-react";
import type { MouseEvent } from "react";
import { useFavourites } from "@/lib/favourites";

interface FavouriteButtonProps {
  productId: number;
  productName: string;
  /** "overlay" is the round heart on product photos; "inline" is the labelled button on the product page. */
  variant?: "overlay" | "inline";
  className?: string;
}

export function FavouriteButton({ productId, productName, variant = "overlay", className = "" }: FavouriteButtonProps) {
  const { has, toggle } = useFavourites();
  const saved = has(productId);

  const onClick = (event: MouseEvent<HTMLButtonElement>) => {
    // Product cards are links – saving must not open the product page.
    event.preventDefault();
    event.stopPropagation();
    toggle(productId);
  };

  const label = saved ? `Remove ${productName} from favourites` : `Save ${productName} to favourites`;

  if (variant === "inline") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        aria-label={label}
        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
          saved
            ? "border-rose-200 bg-rose-50 text-rose-700"
            : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
        } ${className}`}
      >
        <Heart className={`size-4 ${saved ? "fill-rose-500 text-rose-500" : ""}`} aria-hidden />
        {saved ? "Saved" : "Add to favourites"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={label}
      className={`grid size-9 place-items-center rounded-full bg-white/95 shadow-sm ring-1 ring-slate-200 transition hover:bg-white ${className}`}
    >
      <Heart className={`size-4.5 ${saved ? "fill-rose-500 text-rose-500" : "text-slate-700"}`} aria-hidden />
    </button>
  );
}
