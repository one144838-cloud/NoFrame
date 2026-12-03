import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  poweredByHeader: false,
};

// Makes Wrangler bindings available to the regular Next.js dev server too.
initOpenNextCloudflareForDev();

export default nextConfig;
