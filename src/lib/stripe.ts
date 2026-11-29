import "server-only";
import Stripe from "stripe";
import { getStripeSecretKey } from "./env";
import type { CartLineInput } from "./types";

let stripe: Stripe | null | undefined;

export function getStripe(): Stripe | null {
  if (stripe !== undefined) return stripe;
  const key = getStripeSecretKey();
  stripe = key ? new Stripe(key, { appInfo: { name: "TechStairs Storefront" } }) : null;
  return stripe;
}

const METADATA_CHUNK = 450;

/** Stripe metadata values are capped at 500 chars, so cart lines are spread across numbered keys. */
export function encodeLinesMetadata(lines: CartLineInput[]): Record<string, string> {
  const encoded = lines.map((l) => `${l.productId}:${l.variationId}:${l.quantity}`).join(",");
  const metadata: Record<string, string> = {};
  for (let i = 0; i * METADATA_CHUNK < encoded.length; i++) {
    metadata[`cart_${i}`] = encoded.slice(i * METADATA_CHUNK, (i + 1) * METADATA_CHUNK);
  }
  return metadata;
}

export function decodeLinesMetadata(metadata: Record<string, string>): CartLineInput[] {
  let encoded = "";
  for (let i = 0; metadata[`cart_${i}`] !== undefined; i++) encoded += metadata[`cart_${i}`];
  return encoded
    .split(",")
    .filter(Boolean)
    .map((part) => {
      const [productId, variationId, quantity] = part.split(":").map(Number);
      return { productId, variationId, quantity };
    });
}
