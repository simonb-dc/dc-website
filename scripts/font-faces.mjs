/* Build-time filter for src/styles/fonts.css (the one place fonts are
   registered). An @font-face whose file is served from public/ (a url starting
   with "/") is kept only if that file exists when the site is built or served,
   so a face Simon hasn't added yet (public/fonts/matter/) is never declared and
   never requested: no 404 on any page. Faces bundled from node_modules (the
   "Matter Fallback" Inter files, relative urls) are left alone.
   Used by astro.config.mjs; tested by tests/font-faces.spec.ts. */
import { existsSync } from "node:fs";
import { join } from "node:path";

const FACE = /@font-face\s*\{[^}]*\}\s*/g;
const ROOT_URL = /url\(\s*["']?(\/[^"')]+)["']?\s*\)/g;

/** The css with every @font-face whose root-relative file is missing from publicDir removed. */
export function dropMissingFaces(css, publicDir) {
  return css.replace(FACE, block => {
    const files = [...block.matchAll(ROOT_URL)].map(m => m[1]);
    return files.length && files.some(f => !existsSync(join(publicDir, f))) ? "" : block;
  });
}

/** Vite plugin: applies dropMissingFaces to src/styles/fonts.css before Vite's own CSS handling. */
export function fontFaces({ file = "src/styles/fonts.css", publicDir = "public" } = {}) {
  return {
    name: "dc-font-faces",
    enforce: "pre",
    transform(code, id) {
      if (!id.split("?")[0].endsWith(file)) return null;
      return { code: dropMissingFaces(code, join(process.cwd(), publicDir)), map: null };
    },
  };
}
