const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
const gbpWhole = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

export function formatGBP(amount: number, { whole = false } = {}) {
  if (whole && Number.isInteger(amount)) return gbpWhole.format(amount);
  return gbp.format(amount);
}

export function toPence(amount: number) {
  return Math.round(amount * 100);
}

/** Whole-number percent off when the crossed-out price is higher than the selling price. */
export function discountPercent(price: number, compareAt: number | null | undefined) {
  if (!compareAt || compareAt <= price) return null;
  const percent = Math.round((1 - price / compareAt) * 100);
  return percent > 0 ? percent : null;
}

export const COLOR_SWATCHES: Record<string, string> = {
  "space black": "#1f2125",
  "space grey": "#5b5e63",
  "space gray": "#5b5e63",
  silver: "#d9dbde",
  black: "#18181b",
  "deep black": "#0f1012",
  graphite: "#3b3d42",
  "natural titanium": "#b8b2a7",
  "black titanium": "#2e2f31",
  "blue titanium": "#3d4a5c",
  "white titanium": "#eceae6",
  "onyx black": "#1b1c1f",
  "marble grey": "#a7a9ac",
  "cobalt violet": "#5b4b8a",
  "amber yellow": "#e9c46a",
  blue: "#3b6fb6",
  purple: "#8e7cc3",
  starlight: "#efe6d6",
  white: "#f8f8f6",
  platinum: "#e5e4e2",
};

export function swatchFor(color: string) {
  return COLOR_SWATCHES[color.trim().toLowerCase()] ?? "#94a3b8";
}

export function batteryNote(health: number | null, category: string) {
  if (health === null) {
    return category === "accessories"
      ? "Battery tested to meet our minimum performance standard."
      : "Battery health checked and certified above 80% of original capacity.";
  }
  if (health >= 95) return `Battery at ${health}% of original capacity – practically new.`;
  if (health >= 88) return `Battery at ${health}% of original capacity – excellent all-day life.`;
  if (health >= 80) return `Battery at ${health}% of original capacity – above our 80% minimum.`;
  return `Battery at ${health}% of original capacity.`;
}

export function stripTags(html: string) {
  return html
    .replace(/<\/(p|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8217;|&rsquo;/g, "’")
    .replace(/&#8211;|&ndash;/g, "–")
    .replace(/&pound;/g, "£")
    .replace(/[ \t]+/g, " ")
    .trim();
}
