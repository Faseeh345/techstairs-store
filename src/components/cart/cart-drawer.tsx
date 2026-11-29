"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Minus, Plus, RotateCcw, ShieldCheck, Trash2, X } from "lucide-react";
import { formatGBP } from "@/lib/format";
import { DeviceArt } from "../device-art";
import { useCart } from "./cart-provider";

export function CartDrawer() {
  const { items, isOpen, close, subtotal, count, updateQuantity, removeItem } = useCart();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [isOpen, close]);

  return (
    <div className={`fixed inset-0 z-50 ${isOpen ? "" : "pointer-events-none"}`} aria-hidden={!isOpen}>
      <div
        onClick={close}
        className={`absolute inset-0 bg-slate-950/40 transition-opacity duration-300 ${isOpen ? "opacity-100" : "opacity-0"}`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Your basket"
        className={`absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-lg font-bold text-slate-950">
            Your basket <span className="text-slate-400">({count})</span>
          </h2>
          <button onClick={close} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Close basket">
            <X className="size-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <p className="font-display text-lg font-semibold text-slate-900">Your basket is empty</p>
            <p className="text-sm text-slate-500">Professionally refurbished tech, up to 50% less than new.</p>
            <Link
              href="/#shop"
              onClick={close}
              className="mt-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Browse deals
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto px-5">
              {items.map((item) => (
                <li key={item.key} className="flex gap-4 py-4">
                  <Link
                    href={`/product/${item.slug}`}
                    onClick={close}
                    className="grid size-20 shrink-0 place-items-center rounded-xl bg-slate-50"
                  >
                    <DeviceArt category={item.category} color={item.color} className="size-16" label={item.name} />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link
                      href={`/product/${item.slug}`}
                      onClick={close}
                      className="truncate text-sm font-semibold text-slate-900 hover:underline"
                    >
                      {item.name}
                    </Link>
                    <span className="text-xs text-slate-500">{item.variantLabel}</span>
                    <span className="text-[11px] text-slate-400">SKU {item.sku}</span>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="flex items-center rounded-full border border-slate-200">
                        <button
                          className="p-1.5 text-slate-600 hover:text-slate-950"
                          onClick={() => updateQuantity(item.key, item.quantity - 1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm font-medium tabular-nums">{item.quantity}</span>
                        <button
                          className="p-1.5 text-slate-600 hover:text-slate-950 disabled:opacity-30"
                          onClick={() => updateQuantity(item.key, item.quantity + 1)}
                          disabled={item.quantity >= item.maxQuantity}
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold tabular-nums">{formatGBP(item.price * item.quantity)}</span>
                        <button
                          onClick={() => removeItem(item.key)}
                          className="rounded-full p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-3 border-t border-slate-200 bg-slate-50 p-5">
              <div className="flex gap-2 text-xs text-slate-600">
                <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 font-medium text-emerald-800">
                  <RotateCcw className="size-3.5" /> 90-day returns
                </span>
                <span className="flex items-center gap-1 rounded-full bg-blue-50 px-2 py-1 font-medium text-blue-800">
                  <ShieldCheck className="size-3.5" /> 12-month warranty
                </span>
              </div>
              <div className="flex justify-between text-sm text-slate-600">
                <span>Delivery</span>
                <span className="font-medium text-emerald-700">Free</span>
              </div>
              <div className="flex justify-between text-base font-bold text-slate-950">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatGBP(subtotal)}</span>
              </div>
              <Link
                href="/checkout"
                onClick={close}
                className="block rounded-full bg-emerald-600 py-3 text-center text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
              >
                Checkout securely
              </Link>
              <p className="text-center text-[11px] text-slate-500">Prices incl. VAT (margin scheme). Final total confirmed at checkout.</p>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
