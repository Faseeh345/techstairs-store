import Link from "next/link";
import { Logo } from "./logo";
import { NAV_CATEGORIES } from "./site-header";

export function SiteFooter() {
  return (
    <footer className="mt-24 bg-slate-950 text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <Logo variant="footer" />
          <p className="text-sm text-slate-400">
            Professionally refurbished laptops, phones and tablets. Tested in the UK, backed by a 12-month warranty.
          </p>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Shop</h3>
          <ul className="space-y-2 text-sm">
            {NAV_CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link href={`/?category=${c.slug}#shop`} className="hover:text-white">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Help</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href="/returns" className="hover:text-white">90-day returns</Link></li>
            <li><Link href="/terms#warranty" className="hover:text-white">12-month warranty</Link></li>
            <li><Link href="/#grading" className="hover:text-white">How grading works</Link></li>
            <li><Link href="/terms" className="hover:text-white">Terms &amp; conditions</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Contact</h3>
          <ul className="space-y-2 text-sm">
            <li>
              <a href="mailto:contact@techstairs.co.uk" className="hover:text-white">
                contact@techstairs.co.uk
              </a>
            </li>
            <li>
              <a href="tel:+447342818122" className="hover:text-white">
                07342 818122
              </a>
            </li>
            <li className="text-slate-400">Mon–Fri, 9am–5:30pm</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-6 text-xs text-slate-500">
          © TechStairs, techstairs.co.uk. All prices in GBP and include VAT where applicable. Apple, Lenovo, Samsung and
          Dell are trademarks of their respective owners; TechStairs is not affiliated with these brands.
        </p>
      </div>
    </footer>
  );
}
