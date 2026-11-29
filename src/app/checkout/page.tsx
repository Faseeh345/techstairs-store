import type { Metadata } from "next";
import { getStripePublishableKey } from "@/lib/env";
import { CheckoutClient } from "./checkout-client";

export const metadata: Metadata = {
  title: "Secure checkout",
  robots: { index: false },
};

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-950">Secure checkout</h1>
      <p className="mt-1 text-sm text-slate-600">Free tracked UK delivery · 90-day free returns · 12-month warranty</p>
      <CheckoutClient publishableKey={getStripePublishableKey()} />
    </div>
  );
}
