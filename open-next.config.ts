import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Serve prerendered /product/[slug] pages from Worker static assets.
// Without this, OpenNext can 404 dynamic SSG routes when the incremental cache is empty.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
