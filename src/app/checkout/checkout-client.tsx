"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { loadStripe, type Appearance } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { AlertTriangle, Loader2, Lock, RotateCcw, ShieldCheck } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";
import { DeviceArt } from "@/components/device-art";
import { formatGBP } from "@/lib/format";
import type { PricedLine } from "@/lib/types";

interface Quote {
  lines: PricedLine[];
  subtotal: number;
  shipping: number;
  total: number;
  clientSecret: string | null;
  paymentIntentId?: string;
  paymentsEnabled: boolean;
  message?: string;
}

interface Contact {
  email: string;
  name: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  postcode: string;
}

const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;

const appearance: Appearance = {
  theme: "stripe",
  variables: {
    colorPrimary: "#059669",
    colorText: "#0f172a",
    borderRadius: "12px",
    fontFamily: "Inter, system-ui, sans-serif",
  },
};

function validateContact(c: Contact) {
  if (!/^\S+@\S+\.\S+$/.test(c.email)) return "Please enter a valid email address.";
  if (c.name.trim().split(/\s+/).length < 2) return "Please enter your full name.";
  if (!c.line1.trim() || !c.city.trim()) return "Please enter your delivery address.";
  if (!UK_POSTCODE.test(c.postcode.trim())) return "Please enter a valid UK postcode.";
  return null;
}

export function CheckoutClient({ publishableKey }: { publishableKey: string | null }) {
  const { items } = useCart();
  const [quote, setQuote] = useState<{ signature: string; data?: Quote; error?: string } | null>(null);
  const [contact, setContact] = useState<Contact>({
    email: "",
    name: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    postcode: "",
  });
  const intentRef = useRef<string | undefined>(undefined);
  const stripePromise = useMemo(() => (publishableKey ? loadStripe(publishableKey) : null), [publishableKey]);

  const payload = useMemo(
    () => items.map((i) => ({ productId: i.productId, variationId: i.variationId, quantity: i.quantity })),
    [items],
  );
  const signature = JSON.stringify(payload);

  useEffect(() => {
    if (payload.length === 0) return;
    const controller = new AbortController();
    fetch("/api/create-payment-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: payload, paymentIntentId: intentRef.current }),
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Checkout is temporarily unavailable.");
        intentRef.current = json.paymentIntentId ?? intentRef.current;
        setQuote({ signature, data: json });
      })
      .catch((error: Error) => {
        if (error.name !== "AbortError") setQuote({ signature, error: error.message });
      });
    return () => controller.abort();
  }, [payload, signature]);

  if (items.length === 0) {
    return (
      <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="font-display text-xl font-bold">Your basket is empty</p>
        <Link href="/#shop" className="mt-4 inline-block rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white">
          Browse refurbished deals
        </Link>
      </div>
    );
  }

  const current = quote?.signature === signature ? quote : null;
  const data = current?.data;
  const field = (key: keyof Contact) => ({
    value: contact[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setContact((c) => ({ ...c, [key]: e.target.value })),
  });
  const inputClass =
    "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15";

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">1. Contact &amp; delivery</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-slate-600">Email</span>
              <input type="email" autoComplete="email" className={inputClass} {...field("email")} />
            </label>
            <label>
              <span className="mb-1 block text-xs font-medium text-slate-600">Full name</span>
              <input autoComplete="name" className={inputClass} {...field("name")} />
            </label>
            <label>
              <span className="mb-1 block text-xs font-medium text-slate-600">Phone (for courier updates)</span>
              <input type="tel" autoComplete="tel" className={inputClass} {...field("phone")} />
            </label>
            <label className="sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-slate-600">Address line 1</span>
              <input autoComplete="address-line1" className={inputClass} {...field("line1")} />
            </label>
            <label className="sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-slate-600">Address line 2 (optional)</span>
              <input autoComplete="address-line2" className={inputClass} {...field("line2")} />
            </label>
            <label>
              <span className="mb-1 block text-xs font-medium text-slate-600">Town / city</span>
              <input autoComplete="address-level2" className={inputClass} {...field("city")} />
            </label>
            <label>
              <span className="mb-1 block text-xs font-medium text-slate-600">Postcode</span>
              <input autoComplete="postal-code" className={`${inputClass} uppercase`} {...field("postcode")} />
            </label>
          </div>
          <p className="mt-3 text-xs text-slate-500">We currently deliver to UK mainland addresses only.</p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            2. Payment <Lock className="size-4 text-slate-400" aria-hidden />
          </h2>
          {current?.error ? (
            <p className="mt-4 flex gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-800 ring-1 ring-red-200">
              <AlertTriangle className="size-5 shrink-0" aria-hidden /> {current.error}
            </p>
          ) : !data ? (
            <p className="mt-4 flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Confirming prices and stock…
            </p>
          ) : data.paymentsEnabled && data.clientSecret && stripePromise ? (
            <Elements key={data.clientSecret} stripe={stripePromise} options={{ clientSecret: data.clientSecret, appearance }}>
              <PaymentForm contact={contact} total={data.total} />
            </Elements>
          ) : (
            <div className="mt-4 space-y-4">
              <p className="flex gap-2 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200" data-testid="payments-disabled">
                <AlertTriangle className="size-5 shrink-0" aria-hidden />
                <span>
                  Online payments aren&apos;t switched on yet.{" "}
                  {data.message ??
                    (publishableKey ? "" : "Add NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY and STRIPE_SECRET_KEY to enable card, Apple Pay and Google Pay.")}
                </span>
              </p>
              <button
                type="button"
                disabled
                className="w-full cursor-not-allowed rounded-full bg-slate-300 py-4 text-base font-semibold text-white"
              >
                Pay {formatGBP(data.total)}
              </button>
            </div>
          )}
        </section>
      </div>

      <aside className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:sticky lg:top-36">
        <h2 className="font-display text-lg font-bold">Order summary</h2>
        <ul className="divide-y divide-slate-100">
          {items.map((item) => {
            const priced = data?.lines.find((l) => l.variationId === item.variationId);
            return (
              <li key={item.key} className="flex gap-3 py-3">
                <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-slate-50">
                  <DeviceArt category={item.category} color={item.color} className="size-11" label={item.name} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{item.name}</span>
                  <span className="block text-xs text-slate-500">
                    {item.variantLabel} · Qty {item.quantity}
                  </span>
                </span>
                <span className="text-sm font-semibold tabular-nums">
                  {formatGBP(priced?.lineTotal ?? item.price * item.quantity)}
                </span>
              </li>
            );
          })}
        </ul>
        <dl className="space-y-2 border-t border-slate-200 pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-slate-600">Subtotal</dt>
            <dd className="tabular-nums">{data ? formatGBP(data.subtotal) : "…"}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-600">Delivery</dt>
            <dd className="font-medium text-emerald-700">Free</dd>
          </div>
          <div className="flex justify-between text-base font-bold">
            <dt>Total</dt>
            <dd className="tabular-nums" data-testid="checkout-total">{data ? formatGBP(data.total) : "…"}</dd>
          </div>
        </dl>
        <p className="text-[11px] text-slate-500">Total verified against live stock and prices. Includes VAT where applicable.</p>
        <div className="grid grid-cols-2 gap-2 text-xs font-medium">
          <span className="flex items-center gap-1.5 rounded-lg bg-emerald-50 p-2 text-emerald-800">
            <RotateCcw className="size-4" aria-hidden /> 90-day returns
          </span>
          <span className="flex items-center gap-1.5 rounded-lg bg-blue-50 p-2 text-blue-800">
            <ShieldCheck className="size-4" aria-hidden /> 12-mo warranty
          </span>
        </div>
      </aside>
    </div>
  );
}

function PaymentForm({ contact, total }: { contact: Contact; total: number }) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    elements?.fetchUpdates();
  }, [elements, total]);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!stripe || !elements) return;
    const invalid = validateContact(contact);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSubmitting(true);
    setError(null);

    const { error: submitError } = await elements.submit();
    if (submitError) {
      setError(submitError.message ?? "Please check your payment details.");
      setSubmitting(false);
      return;
    }

    const address = {
      line1: contact.line1,
      line2: contact.line2 || undefined,
      city: contact.city,
      postal_code: contact.postcode.toUpperCase(),
      country: "GB",
    };
    const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
      confirmParams: {
        return_url: `${window.location.origin}/checkout/success`,
        receipt_email: contact.email,
        shipping: { name: contact.name, phone: contact.phone || undefined, address },
        payment_method_data: { billing_details: { name: contact.name, email: contact.email } },
      },
    });

    if (confirmError) {
      setError(confirmError.message ?? "Your payment could not be completed.");
      setSubmitting(false);
      return;
    }
    router.push(`/checkout/success?payment_intent=${paymentIntent?.id ?? ""}`);
  };

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4">
      <PaymentElement options={{ layout: "tabs", defaultValues: { billingDetails: { address: { country: "GB" } } } }} />
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={!stripe || submitting}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 py-4 text-base font-semibold text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-700 disabled:opacity-60"
      >
        {submitting ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Lock className="size-4" aria-hidden />}
        Pay {formatGBP(total)}
      </button>
      <p className="text-center text-xs text-slate-500">
        Payments are processed securely by Stripe. By paying you agree to our{" "}
        <Link href="/terms" className="underline">terms</Link>.
      </p>
    </form>
  );
}
