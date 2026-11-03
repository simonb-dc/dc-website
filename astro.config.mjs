// @ts-check
import { defineConfig } from "astro/config";

// Static site: every page is built to plain HTML at build time.
// Images in /public are served as-is (already WebP and sized), so Astro's
// image pipeline is not used.
export default defineConfig({
  output: "static",
  trailingSlash: "ignore",
  build: { format: "directory" },
  devToolbar: { enabled: false },
});
