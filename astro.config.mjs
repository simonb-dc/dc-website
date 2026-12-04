// @ts-check
import { defineConfig } from "astro/config";
import { fontFaces } from "./scripts/font-faces.mjs";

// Static site: every page is built to plain HTML at build time.
// Images in /public are served as-is (already WebP and sized), so Astro's
// image pipeline is not used.
export default defineConfig({
  // The current site this replaces; used for absolute URLs in /sitemap.xml.
  // Confirm before launch (docs/open-items.md).
  site: "https://www.daveclarkdesign.com",
  output: "static",
  trailingSlash: "ignore",
  build: { format: "directory" },
  devToolbar: { enabled: false },
  // A Matter @font-face is only declared while its file is in public/
  // (scripts/font-faces.mjs), so a missing file is never requested.
  vite: { plugins: [fontFaces()] },
});
