import { BadgeCheck, RotateCcw, ShieldCheck, Truck } from "lucide-react";

export const TRUST_POINTS = [
  { icon: RotateCcw, title: "90-day returns", detail: "Free returns, no questions asked" },
  { icon: ShieldCheck, title: "12-month warranty", detail: "Covers faults, parts & labour" },
  { icon: BadgeCheck, title: "40+ point check", detail: "Tested & certified in the UK" },
  { icon: Truck, title: "Free UK delivery", detail: "Tracked, dispatched next working day" },
];

export function TrustBadgeRow({ compact = false }: { compact?: boolean }) {
  return (
    <ul className={`grid gap-3 ${compact ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4"}`}>
      {TRUST_POINTS.map(({ icon: Icon, title, detail }) => (
        <li key={title} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
            <Icon className="size-5" aria-hidden />
          </span>
          <span>
            <span className="block text-sm font-semibold text-slate-900">{title}</span>
            <span className="block text-xs text-slate-500">{detail}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
