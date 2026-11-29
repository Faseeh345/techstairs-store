import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { decodeLinesMetadata, getStripe } from "@/lib/stripe";
import { getWooClient, wcPost } from "@/lib/woocommerce";

interface WCOrder {
  id: number;
  number: string;
  status: string;
  total: string;
}

interface OrderResult {
  orderId: number | null;
  orderNumber: string | null;
  demo: boolean;
  email: string | null;
  total: number;
}

// Guards against the success page firing twice for the same payment within one server instance;
// PaymentIntent metadata (wc_order_id) is the durable idempotency record.
const inFlight = new Map<string, Promise<OrderResult>>();

function splitName(name: string | null | undefined) {
  const parts = (name ?? "").trim().split(/\s+/);
  return { first_name: parts[0] ?? "", last_name: parts.slice(1).join(" ") };
}

async function createOrder(stripe: Stripe, intent: Stripe.PaymentIntent): Promise<OrderResult> {
  const charge = typeof intent.latest_charge === "object" ? intent.latest_charge : null;
  const email = intent.receipt_email ?? charge?.billing_details.email ?? null;
  const total = intent.amount_received / 100 || intent.amount / 100;

  if (intent.metadata.wc_order_id) {
    return {
      orderId: Number(intent.metadata.wc_order_id),
      orderNumber: intent.metadata.wc_order_number ?? intent.metadata.wc_order_id,
      demo: false,
      email,
      total,
    };
  }

  if (!getWooClient()) {
    console.warn(`[orders] WooCommerce not configured – payment ${intent.id} recorded in Stripe only.`);
    return { orderId: null, orderNumber: null, demo: true, email, total };
  }

  const lines = decodeLinesMetadata(intent.metadata);
  if (lines.length === 0) throw new Error(`PaymentIntent ${intent.id} has no cart metadata.`);

  const billingSource = charge?.billing_details;
  const shipping = intent.shipping;
  const shippingAddress = {
    ...splitName(shipping?.name ?? billingSource?.name),
    address_1: shipping?.address?.line1 ?? "",
    address_2: shipping?.address?.line2 ?? "",
    city: shipping?.address?.city ?? "",
    postcode: shipping?.address?.postal_code ?? "",
    country: shipping?.address?.country ?? "GB",
  };
  const billing = {
    ...splitName(billingSource?.name ?? shipping?.name),
    address_1: billingSource?.address?.line1 ?? shippingAddress.address_1,
    address_2: billingSource?.address?.line2 ?? shippingAddress.address_2,
    city: billingSource?.address?.city ?? shippingAddress.city,
    postcode: billingSource?.address?.postal_code ?? shippingAddress.postcode,
    country: billingSource?.address?.country ?? "GB",
    email: email ?? "",
    phone: shipping?.phone ?? billingSource?.phone ?? "",
  };

  const paid = intent.status === "succeeded";
  const order = await wcPost<WCOrder>("orders", {
    status: paid ? "processing" : "on-hold",
    currency: "GBP",
    payment_method: "stripe",
    payment_method_title: "Card / Apple Pay / Google Pay (Stripe)",
    set_paid: paid,
    transaction_id: intent.id,
    billing,
    shipping: shippingAddress,
    line_items: lines.map((l) => ({ product_id: l.productId, variation_id: l.variationId, quantity: l.quantity })),
    shipping_lines: [{ method_id: "free_shipping", method_title: "Free tracked UK delivery", total: "0.00" }],
    meta_data: [
      { key: "stripe_payment_intent", value: intent.id },
      { key: "stripe_amount_gbp", value: total.toFixed(2) },
    ],
  });

  await stripe.paymentIntents.update(intent.id, {
    metadata: { wc_order_id: String(order.id), wc_order_number: order.number },
  });

  return { orderId: order.id, orderNumber: order.number, demo: false, email, total };
}

export async function POST(request: Request) {
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json({ error: "Payments are not configured." }, { status: 503 });
  }

  let paymentIntentId: string | undefined;
  try {
    ({ paymentIntentId } = await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!paymentIntentId?.startsWith("pi_")) {
    return NextResponse.json({ error: "Missing payment reference." }, { status: 400 });
  }

  let intent: Stripe.PaymentIntent;
  try {
    intent = await stripe.paymentIntents.retrieve(paymentIntentId, { expand: ["latest_charge"] });
  } catch {
    return NextResponse.json({ error: "Payment not found." }, { status: 404 });
  }

  if (intent.metadata.source !== "techstairs-web") {
    return NextResponse.json({ error: "Payment not recognised." }, { status: 400 });
  }
  if (intent.status !== "succeeded" && intent.status !== "processing") {
    return NextResponse.json({ error: `Payment not completed (status: ${intent.status}).` }, { status: 402 });
  }

  let pending = inFlight.get(intent.id);
  if (!pending) {
    pending = createOrder(stripe, intent).finally(() => setTimeout(() => inFlight.delete(intent.id), 60_000));
    inFlight.set(intent.id, pending);
  }

  try {
    const result = await pending;
    return NextResponse.json({ ...result, paymentStatus: intent.status });
  } catch (error) {
    console.error(`[orders] Failed to create WooCommerce order for ${intent.id}`, error);
    return NextResponse.json(
      {
        error:
          "Your payment was successful but we couldn't record your order automatically. Our team has been alerted and will email you shortly.",
        paymentStatus: intent.status,
      },
      { status: 502 },
    );
  }
}
