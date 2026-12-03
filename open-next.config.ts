import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Chat, auth and presence are dynamic. Only prerendered routes (e.g. /login)
// use this read-only cache, so no R2 bucket or D1 database is required.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
