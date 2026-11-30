import { swatchFor } from "@/lib/format";

interface DeviceArtProps {
  category: string;
  color?: string;
  className?: string;
  label?: string;
}

/** Lightweight vector product render used when a product has no photography yet. */
export function DeviceArt({ category, color = "Silver", className, label }: DeviceArtProps) {
  const body = swatchFor(color);
  const id = `g-${category}-${color.replace(/\W/g, "")}`;

  return (
    <svg viewBox="0 0 240 180" className={className} role="img" aria-label={label ?? `${color} ${category}`}>
      <defs>
        <linearGradient id={`${id}-screen`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="55%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#5b7cde" />
        </linearGradient>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={body} />
          <stop offset="100%" stopColor={body} stopOpacity="0.8" />
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="164" rx="92" ry="7" fill="#0f172a" opacity="0.08" />
      {category === "laptops" && (
        <g>
          <rect x="46" y="22" width="148" height="100" rx="8" fill={`url(#${id}-body)`} />
          <rect x="53" y="29" width="134" height="86" rx="3" fill={`url(#${id}-screen)`} />
          <path d="M26 128h188l-10 16a8 8 0 0 1-7 4H43a8 8 0 0 1-7-4z" fill={`url(#${id}-body)`} />
          <rect x="102" y="128" width="36" height="5" rx="2.5" fill="#0f172a" opacity="0.15" />
          <path d="M70 60l18 18 34-36" stroke="#b3c5ef" strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.55" />
        </g>
      )}
      {category === "smartphones" && (
        <g>
          <rect x="84" y="12" width="72" height="146" rx="16" fill={`url(#${id}-body)`} />
          <rect x="89" y="17" width="62" height="136" rx="12" fill={`url(#${id}-screen)`} />
          <rect x="108" y="23" width="24" height="7" rx="3.5" fill="#020617" />
          <path d="M104 86l12 12 22-24" stroke="#b3c5ef" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.55" />
        </g>
      )}
      {category === "tablets" && (
        <g>
          <rect x="52" y="16" width="136" height="142" rx="12" fill={`url(#${id}-body)`} />
          <rect x="59" y="23" width="122" height="128" rx="6" fill={`url(#${id}-screen)`} />
          <path d="M98 88l16 16 30-32" stroke="#b3c5ef" strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.55" />
        </g>
      )}
      {category !== "laptops" && category !== "smartphones" && category !== "tablets" && (
        <g>
          <rect x="74" y="54" width="92" height="80" rx="26" fill={`url(#${id}-body)`} stroke="#cbd5e1" />
          <rect x="74" y="54" width="92" height="22" rx="11" fill="#0f172a" opacity="0.06" />
          <circle cx="120" cy="112" r="4" fill="#0b2a6f" />
          <path d="M96 40c0-14 10-22 24-22s24 8 24 22" stroke="#94a3b8" strokeWidth="5" fill="none" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
