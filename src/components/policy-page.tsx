import { TrustBadgeRow } from "./trust-badges";

export function PolicyPage({
  eyebrow,
  title,
  intro,
  updated,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white">
      <div className="border-b border-slate-200 bg-slate-50">
        <div className="mx-auto max-w-3xl px-4 py-12">
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">{eyebrow}</p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight text-slate-950">{title}</h1>
          <p className="mt-3 text-lg text-slate-600">{intro}</p>
          <p className="mt-4 text-xs text-slate-500">Last updated: {updated}</p>
        </div>
      </div>
      <div className="mx-auto max-w-3xl px-4 py-10">
        <TrustBadgeRow compact />
        <article className="prose-policy mt-6">{children}</article>
      </div>
    </div>
  );
}
