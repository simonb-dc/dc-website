import { test, expect } from "@playwright/test";
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error plain ES module, no types
import { dropMissingFaces } from "../scripts/font-faces.mjs";

/* scripts/font-faces.mjs: an @font-face whose public/ file is missing is
   dropped at build time; one whose file is present, and the bundled
   "Matter Fallback" faces, are kept. No browser needed. */
const css = readFileSync("src/styles/fonts.css", "utf8");
const faces = (s: string) => [...s.matchAll(/@font-face\s*\{[^}]*\}/g)].map(m => m[0]);

test("a missing Matter file drops only its own @font-face", () => {
  const pub = mkdtempSync(join(tmpdir(), "fonts-"));
  mkdirSync(join(pub, "fonts/matter"), { recursive: true });
  const none = faces(dropMissingFaces(css, pub));
  expect(none.some(f => f.includes("/fonts/matter/"))).toBe(false);
  expect(none.filter(f => f.includes('"Matter Fallback"'))).toHaveLength(2);

  writeFileSync(join(pub, "fonts/matter/matter-regular.woff2"), "");
  const one = faces(dropMissingFaces(css, pub));
  expect(one.filter(f => f.includes("matter-regular.woff2"))).toHaveLength(1);
  expect(one.some(f => f.includes("matter-medium.woff2"))).toBe(false);

  writeFileSync(join(pub, "fonts/matter/matter-medium.woff2"), "");
  expect(faces(dropMissingFaces(css, pub))).toEqual(faces(css));
});

test("the built CSS declares exactly the Matter faces whose files are in public/", () => {
  const present = ["matter-regular.woff2", "matter-medium.woff2"].filter(f => existsSync(`public/fonts/matter/${f}`)).length;
  const built = readdirSync("dist/_astro").filter(f => f.endsWith(".css")).map(f => readFileSync(join("dist/_astro", f), "utf8")).join("\n");
  const declared = faces(built).filter(f => f.includes("/fonts/matter/")).length;
  expect(declared).toBe(present);
});
