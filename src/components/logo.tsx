import Link from "next/link";

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="TechStairs home">
      <span className="grid size-9 place-items-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/30">
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
          <path d="M4 20h5v-5h5v-5h6V4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className={`font-display text-xl font-extrabold tracking-tight ${inverted ? "text-white" : "text-slate-950"}`}>
        Tech<span className="text-emerald-600">Stairs</span>
      </span>
    </Link>
  );
}
