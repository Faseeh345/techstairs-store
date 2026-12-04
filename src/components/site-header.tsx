import Link from "next/link";
import { RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { CartButton } from "./cart/cart-button";
import { Logo } from "./logo";
import { SavedLink } from "./saved-link";

export const NAV_CATEGORIES = [
  { slug: "laptops", name: "Laptops" },
  { slug: "smartphones", name: "Smartphones" },
  { slug: "tablets", name: "Tablets" },
  { slug: "accessories", name: "Accessories" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="bg-brand-800 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-4 px-4 py-1.5 text-[11px] font-medium sm:justify-between sm:text-xs">
          <Link href="/returns" className="flex items-center gap-1.5 hover:text-brand-200">
            <RotateCcw className="size-3.5 text-brand-300" aria-hidden />
            90-day free returns
          </Link>
          <Link href="/terms#warranty" className="flex items-center gap-1.5 hover:text-brand-200">
            <ShieldCheck className="size-3.5 text-brand-300" aria-hidden />
            12-month warranty
          </Link>
          <span className="hidden items-center gap-1.5 sm:flex">
            <Truck className="size-3.5 text-brand-300" aria-hidden />
            Free tracked UK delivery
          </span>
        </div>
      </div>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4">
        <Logo />
        <nav aria-label="Categories" className="hidden flex-1 items-center gap-1 md:flex">
          {NAV_CATEGORIES.map((c) => (
            <Link
              key={c.slug}
              href={`/?category=${c.slug}#shop`}
              className="rounded-full px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950"
            >
              {c.name}
            </Link>
          ))}
          <Link
            href="/#grading"
            className="rounded-full px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950"
          >
            How grading works
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <SavedLink />
          <CartButton />
        </div>
      </div>
      <nav
        aria-label="Categories (mobile)"
        className="flex gap-2 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden [scrollbar-width:none]"
      >
        {NAV_CATEGORIES.map((c) => (
          <Link
            key={c.slug}
            href={`/?category=${c.slug}#shop`}
            className="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 active:bg-slate-100"
          >
            {c.name}
          </Link>
        ))}
        <Link
          href="/#grading"
          className="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700"
        >
          Grading
        </Link>
      </nav>
    </header>
  );
}
