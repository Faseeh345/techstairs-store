import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  cacheComponents: false,
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      {
        source: "/products/:slug",
        destination: "/product/:slug",
        permanent: true,
      },
      // Old short model slugs → full title slugs
      {
        source: "/product/dell-latitude-5420",
        destination:
          "/product/dell-latitude-5420-i5-11th-gen-8gb-256-ssd-grade-a-original-charger-included",
        permanent: true,
      },
      {
        source: "/product/hp-elitebook-840-g8",
        destination: "/product/hp-840-g8-i5-11th-gen-8-256-original-charger",
        permanent: true,
      },
      {
        source: "/product/hp-zbook-firefly-14-g8",
        destination:
          "/product/hp-zbook-firefly-14-g8-i7-1165g7-mobile-workstation-16-256-original-charger",
        permanent: true,
      },
      {
        source: "/product/microsoft-surface-laptop-5",
        destination:
          "/product/microsoft-surface-5-i5-12th-gen-16-256-touchscreen-original-charger-box-packed",
        permanent: true,
      },
      {
        source: "/product/lenovo-thinkpad-x1-carbon-gen-9",
        destination:
          "/product/lenovo-x1-carbon-gen-9-core-i7-11th-gen-16-256-original-charger-14-inches",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;

initOpenNextCloudflareForDev();
