const PLACEHOLDER_PATTERN = /your|placeholder|xxx|changeme|replace|example|<|>/i;

export function isRealValue(value: string | undefined, prefix?: string): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed || PLACEHOLDER_PATTERN.test(trimmed)) return false;
  if (prefix && !trimmed.startsWith(prefix)) return false;
  return true;
}

export function getWooConfig() {
  const url = process.env.WC_STORE_URL?.trim() || "https://api.techstairs.co.uk";
  const consumerKey = process.env.WC_CONSUMER_KEY;
  const consumerSecret = process.env.WC_CONSUMER_SECRET;
  if (!isRealValue(consumerKey, "ck_") || !isRealValue(consumerSecret, "cs_")) return null;
  return { url, consumerKey, consumerSecret };
}

export function getStripeSecretKey() {
  const key = process.env.STRIPE_SECRET_KEY;
  return isRealValue(key, "sk_") ? key : null;
}

export function getStripePublishableKey() {
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  return isRealValue(key, "pk_") ? key : null;
}

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://techstairs.co.uk";
