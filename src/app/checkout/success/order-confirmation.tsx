"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, RotateCcw, ShieldCheck } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";
import { formatGBP } from "@/lib/format";

interface OrderResponse {
  orderId: number | null;
  orderNumber: string | null;
  demo: boolean;
  email: string | null;
  total: number;
  paymentStatus: string;
  error?: string;
}

export function OrderConfirmation() {
  const params = useSearchParams();
  const paymentIntentId = params.get("payment_intent");
  const { clear } = useCart();
  const [result, setResult] = useState<OrderResponse | { error: string } | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!paymentIntentId || started.current) return;
    started.current = true;
    fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentIntentId }),
    })
      .then(async (res) => {
        const json = await res.json();
        // Only clear the basket once the order API succeeds, so a paid customer
        // still has line items on screen if WooCommerce recording failed.
        if (res.ok) clear();
        setResult(res.ok ? json : { error: json.error ?? "We couldn't confirm your order." });
      })
      .catch(() => setResult({ error: "We couldn't reach our servers to confirm your order." }));
  }, [paymentIntentId, clear]);

  if (!paymentIntentId) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="font-display text-xl font-bold">No payment found</p>
        <p className="mt-2 text-slate-600">If you&apos;ve just paid, check your email for a receipt.</p>
        <Link href="/" className="mt-6 inline-block rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white">
          Back to the shop
        </Link>
      </div>
    );
  }

  if (!result) {
    return (
      <p className="flex items-center justify-center gap-2 text-slate-500">
        <Loader2 className="size-5 animate-spin" aria-hidden /> Confirming your order…
      </p>
    );
  }

  if ("error" in result && result.error) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8">
        <AlertTriangle className="size-8 text-amber-600" aria-hidden />
        <p className="mt-3 font-display text-xl font-bold text-amber-950">We&apos;re checking your order</p>
        <p className="mt-2 text-amber-900">{result.error}</p>
        <p className="mt-4 text-sm text-amber-800">
          Payment reference: <span className="font-mono">{paymentIntentId}</span>. Questions? Email{" "}
          <a href="mailto:contact@techstairs.co.uk" className="underline">contact@techstairs.co.uk</a>
          {" "}or call{" "}
          <a href="tel:+447342818122" className="underline">07342 818122</a>.
        </p>
      </div>
    );
  }

  const order = result as OrderResponse;
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <CheckCircle2 className="mx-auto size-14 text-brand-600" aria-hidden />
      <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight">Thank you – your order is confirmed</h1>
      <p className="mt-2 text-slate-600">
        {order.orderNumber ? (
          <>
            Order <span className="font-semibold text-slate-900">#{order.orderNumber}</span> ·{" "}
          </>
        ) : null}
        {formatGBP(order.total)} paid
        {order.email ? <> · Receipt sent to {order.email}</> : null}
      </p>
      {order.paymentStatus === "processing" && (
        <p className="mt-3 text-sm text-slate-600">Your bank is still processing the payment – we&apos;ll email you once it clears.</p>
      )}
      {order.demo && (
        <p className="mt-3 text-sm text-amber-700">Store backend not connected – payment recorded in Stripe only.</p>
      )}
      <div className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-3 text-sm font-medium">
        <span className="flex items-center justify-center gap-2 rounded-xl bg-brand-50 p-3 text-brand-800">
          <RotateCcw className="size-4" aria-hidden /> 90-day returns
        </span>
        <span className="flex items-center justify-center gap-2 rounded-xl bg-blue-50 p-3 text-blue-800">
          <ShieldCheck className="size-4" aria-hidden /> 12-month warranty
        </span>
      </div>
      <Link href="/" className="mt-8 inline-block rounded-full bg-slate-950 px-6 py-3 text-sm font-semibold text-white">
        Continue shopping
      </Link>
    </div>
  );
}
