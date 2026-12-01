import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { CartProvider } from "@/components/cart/cart-provider";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SITE_URL } from "@/lib/env";
import { organizationJsonLd, toJsonLd, websiteJsonLd } from "@/lib/seo";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], weight: ["600", "700", "800"] });

const DEFAULT_TITLE = "TechStairs – Refurbished Laptops & Phones | 12-Month Warranty";
const DEFAULT_DESCRIPTION =
  "Professionally refurbished MacBooks, ThinkPads, iPhones and tablets. Tested in the UK, 90-day free returns and a 12-month warranty as standard.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: "%s | TechStairs",
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: "TechStairs",
  authors: [{ name: "TechStairs", url: SITE_URL }],
  creator: "TechStairs",
  publisher: "TechStairs",
  formatDetection: { telephone: true, email: true },
  openGraph: {
    type: "website",
    siteName: "TechStairs",
    locale: "en_GB",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    url: SITE_URL,
    images: [{ url: "/techstairs-logo.jpg", alt: "TechStairs" }],
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: ["/techstairs-logo.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
};

export const viewport: Viewport = {
  themeColor: "#0B2A6F",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const orgLd = toJsonLd(organizationJsonLd());
  const siteLd = toJsonLd(websiteJsonLd());

  return (
    <html lang="en-GB" className={`${inter.variable} ${manrope.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-surface text-slate-900">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: orgLd }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: siteLd }} />
        <CartProvider>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}
