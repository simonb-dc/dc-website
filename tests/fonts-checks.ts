import { test, expect } from "@playwright/test";
import { existsSync } from "node:fs";

/* Matter (src/styles/fonts.css). Shared by the Chromium test (fonts.spec.ts)
   and the iPhone WebKit test (fonts.webkit.spec.ts), at 375, 640 and 1280.

   Checks 1 to 3 need Matter's files, which Simon adds to public/fonts/matter/
   (the Displaay Web licence is outstanding; see docs/open-items.md). While a
   file is missing its checks are skipped, naming the missing path: never
   passed. Check 0 runs instead: the build drops a missing face's @font-face
   (scripts/font-faces.mjs), so it is never declared or requested. Check 4
   always runs. */

const WIDTHS = [375, 640, 1280];

const FACES = [
  { weight: 400, file: "public/fonts/matter/matter-regular.woff2", url: "/fonts/matter/matter-regular.woff2", width: 1236.0 },
  { weight: 500, file: "public/fonts/matter/matter-medium.woff2", url: "/fonts/matter/matter-medium.woff2", width: 1253.0 },
];

/* Probe text and settings agreed for the rendered proof. Plain Inter 400 is
   1290.58px wide here, so a match on Matter's width can't come from Inter. */
const PROBE = "What you build defines you";

/* Representative elements, per page: each selector must match at least once. */
const ROLES: { path: string; selectors: Record<string, string> }[] = [
  { path: "/", selectors: { "display heading": "h1.t-mega", "nav link": ".nav__links a", "nav button": ".nav .cta", "body text": "p.t-body", "mobile menu button": ".nav__mobile button", "mobile menu link": ".menu__link", "footer links": ".footer__links a" } },
  { path: "/services/", selectors: { "page title": "h1.t-h1", "section title": "h2.t-h2", "tag": "a.tag", "body text": "p" } },
  { path: "/contact/", selectors: { "form input": "input.t-body", "form textarea": "textarea", "form button": "button[type=submit]", "team tab": ".team__tab", "page heading": "h1" } },
];

/** Font family list without quotes or spaces, so Chromium and WebKit serialise alike. */
const norm = (s: string) => s.replace(/["'\s]/g, "");

export function matterChecks() {
  for (const width of WIDTHS) {
    for (const face of FACES) {
      test(`0. a missing Matter ${face.weight} file is never declared or requested (${width})`, async ({ page }) => {
        test.skip(existsSync(face.file), `${face.file} is present: checks 1 to 3 cover it`);
        const requested: string[] = [];
        page.on("request", r => { if (new URL(r.url()).pathname.startsWith("/fonts/matter/")) requested.push(r.url()); });
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/");
        const declared = await page.evaluate(async url => {
          await document.fonts.ready;
          const faces = [...document.fonts].filter(f => f.family.replace(/["']/g, "") === "Matter").map(f => f.weight);
          const rules = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules]; } catch { return []; } })
            .filter(r => r instanceof CSSFontFaceRule && r.cssText.includes(url)).length;
          return { faces, rules };
        }, face.url);
        expect(declared.rules, `@font-face rules naming ${face.url}`).toBe(0);
        expect(declared.faces.map(w => (w === "normal" ? "400" : String(w))), "Matter faces in document.fonts").not.toContain(String(face.weight));
        expect(requested, "requests to /fonts/matter/").toEqual([]);
      });

      test.describe(`Matter ${face.weight} (${width})`, () => {
        test.beforeEach(async ({ page }) => {
          test.skip(!existsSync(face.file), `Missing ${face.file}`);
          /* The tests serve dist/: a file added to public/ needs a rebuild. */
          expect(existsSync(face.file.replace(/^public\//, "dist/")), `${face.file} is in public/ but not in dist/: run npm run build`).toBe(true);
          await page.setViewportSize({ width, height: 900 });
        });

        test(`1. ${face.url} is served (200)`, async ({ page }) => {
          const statuses: number[] = [];
          page.on("response", r => { if (new URL(r.url()).pathname === face.url) statuses.push(r.status()); });
          await page.goto("/");
          await page.evaluate(() => document.fonts.ready);
          expect(statuses.length, `${face.url} was requested`).toBeGreaterThan(0);
          // A preload and the @font-face share one request; a 304 would mean a cached copy, which a fresh page never has.
          for (const s of statuses) expect(s, `${face.url} status`).toBe(200);
        });

        test(`2. document.fonts reports Matter ${face.weight} as loaded`, async ({ page }) => {
          await page.goto("/");
          const status = await page.evaluate(async weight => {
            await document.fonts.ready;
            const f = [...document.fonts].find(f => f.family.replace(/["']/g, "") === "Matter" && /* WebKit may serialise weight 400 as "normal" */
              (f.weight === "normal" ? "400" : String(f.weight)) === String(weight));
            return f?.status ?? "not registered";
          }, face.weight);
          expect(status).toBe("loaded");
        });

        test(`3. a ${face.weight} probe measures Matter's width (${face.width}px ±1)`, async ({ page }) => {
          await page.goto("/");
          const measured = await page.evaluate(async ({ weight, text }) => {
            await document.fonts.load(`${weight} 100px Matter`);
            const probe = document.createElement("span");
            /* font-kerning after the font shorthand, which resets it. nowrap and
               absolute only stop the probe wrapping at narrow widths. */
            probe.style.cssText = `font: ${weight} 100px Matter, monospace; font-kerning: none; letter-spacing: 0; white-space: nowrap; position: absolute; left: 0; top: 0;`;
            probe.textContent = text;
            document.body.append(probe);
            const w = probe.getBoundingClientRect().width;
            probe.remove();
            return w;
          }, { weight: face.weight, text: PROBE });
          expect(Math.abs(measured - face.width), `measured ${measured.toFixed(2)}px, Matter is ${face.width}px (Inter 400 is 1290.58px)`).toBeLessThanOrEqual(1);
        });
      });
    }

    for (const { path, selectors } of ROLES) {
      test(`4. text on ${path} uses --font-primary (${width})`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        const r = await page.evaluate(sel => {
          const primary = getComputedStyle(document.documentElement).getPropertyValue("--font-primary");
          const found: Record<string, string[]> = {};
          for (const [role, s] of Object.entries(sel)) {
            found[role] = [...document.querySelectorAll(s)].map(el => getComputedStyle(el).fontFamily);
          }
          return { primary, found };
        }, selectors);
        expect(norm(r.primary), "--font-primary").toBe("Matter,MatterFallback,system-ui,sans-serif");
        for (const [role, families] of Object.entries(r.found)) {
          expect(families.length, `${role} (${selectors[role]}) is on ${path}`).toBeGreaterThan(0);
          for (const f of families) expect(norm(f), `${role} font-family`).toBe(norm(r.primary));
        }
      });
    }
  }
}
