"use client";

import { ShoppingBag } from "lucide-react";
import { useCart } from "./cart-provider";

export function CartButton() {
  const { count, open } = useCart();
  return (
    <button
      type="button"
      onClick={open}
      className="relative flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
      aria-label={`Open basket, ${count} item${count === 1 ? "" : "s"}`}
    >
      <ShoppingBag className="size-4" aria-hidden />
      <span className="hidden sm:inline">Basket</span>
      <span
        className={`grid min-w-5 place-items-center rounded-full px-1 text-xs ${count ? "bg-emerald-500 text-white" : "bg-white/15"}`}
      >
        {count}
      </span>
    </button>
  );
}
