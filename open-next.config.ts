// Cloudflare Workers build (npm run cf:build / cf:deploy).
// Prerendered pages are served from the static assets; nothing is written back, so no R2 or KV is needed (₹0).
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
