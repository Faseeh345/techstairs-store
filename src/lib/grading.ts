export const CONDITIONS = ["Pristine", "Good", "Fair"] as const;

export type Condition = (typeof CONDITIONS)[number];

export const GRADING: Record<
  Condition,
  { summary: string; screen: string; body: string; battery: string; tone: string }
> = {
  Pristine: {
    summary: "Looks like new. No visible signs of use, even up close.",
    screen: "Flawless display, no scratches",
    body: "No visible marks at arm's length or up close",
    battery: "At least 90% of original capacity",
    tone: "emerald",
  },
  Good: {
    summary: "Light signs of use that are invisible from arm's length.",
    screen: "No scratches visible when the screen is on",
    body: "Light micro-scratches on the casing",
    battery: "At least 85% of original capacity",
    tone: "blue",
  },
  Fair: {
    summary: "Visible signs of use, fully functional. Our best value grade.",
    screen: "Light scratches possible, none affecting use",
    body: "Visible scuffs or small dents on the casing",
    battery: "At least 80% of original capacity",
    tone: "amber",
  },
};

export function isCondition(value: string): value is Condition {
  return (CONDITIONS as readonly string[]).includes(value);
}
