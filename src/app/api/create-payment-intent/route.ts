import { NextResponse } from "next/server";
import { toPence } from "@/lib/format";
import { encodeLinesMetadata, getStripe } from "@/lib/stripe";
import type { CartLineInput } from "@/lib/types";
import { PricingError, priceCartLines } from "@/lib/woocommerce";

export async function POST(request: Request) {
  let body: { items?: CartLineInput[]; paymentIntentId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  let lines;
  try {
    lines = await priceCartLines(body.items ?? []);
  } catch (error) {
    if (error instanceof PricingError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[checkout] pricing failed", error);
    return NextResponse.json({ error: "We couldn't price your basket. Please try again." }, { status: 502 });
  }

  const subtotal = Math.round(lines.reduce((sum, l) => sum + l.lineTotal, 0) * 100) / 100;
  const shipping = 0;
  const total = subtotal + shipping;
  const summary = { lines, subtotal, shipping, total, currency: "gbp" as const };

  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json({
      ...summary,
      clientSecret: null,
      paymentsEnabled: false,
      message: "Add STRIPE_SECRET_KEY and NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY to enable card, Apple Pay and Google Pay.",
    });
  }

  const params = {
    amount: toPence(total),
    currency: "gbp",
    metadata: { source: "techstairs-web", ...encodeLinesMetadata(lines) },
  };

  try {
    // Re-use the shopper's existing PaymentIntent when the basket changes so we don't leave orphans behind.
    if (body.paymentIntentId?.startsWith("pi_")) {
      const existing = await stripe.paymentIntents.retrieve(body.paymentIntentId).catch(() => null);
      if (existing && ["requires_payment_method", "requires_confirmation"].includes(existing.status)) {
        const staleKeys = Object.keys(existing.metadata).filter((k) => k.startsWith("cart_"));
        const updated = await stripe.paymentIntents.update(existing.id, {
          amount: params.amount,
          metadata: { ...Object.fromEntries(staleKeys.map((k) => [k, ""])), ...params.metadata },
        });
        return NextResponse.json({
          ...summary,
          clientSecret: updated.client_secret,
          paymentIntentId: updated.id,
          paymentsEnabled: true,
        });
      }
    }

    const intent = await stripe.paymentIntents.create({
      ...params,
      automatic_payment_methods: { enabled: true },
    });
    return NextResponse.json({
      ...summary,
      clientSecret: intent.client_secret,
      paymentIntentId: intent.id,
      paymentsEnabled: true,
    });
  } catch (error) {
    console.error("[checkout] Stripe error", error);
    return NextResponse.json({ error: "Payment provider unavailable. Please try again shortly." }, { status: 502 });
  }
}
