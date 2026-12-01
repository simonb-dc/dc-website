/* Figma match check. Compares every built page with Figma and fails on any
   difference (CLAUDE.md → The one rule).

   - 1280: each page against its Desktop frame (named by its address).
   - 640 / 320: each block against its component's Tablet / Mobile variant.
   - 1280 / 640 / 320: every Responsive variable against the CSS custom
     property with the same code name.

   Figma is read once per run by global-setup.ts. Each test writes its rows
   to figma-report/, and report.ts turns them into the pull request summary. */
import { test, expect, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pages } from "../pages";
import { settle } from "../helpers";
import { CACHE, type Cache, type Node } from "./figma-api";
import { BREAKPOINT_PROPS, diff, figmaBlocks, isSectionLike, measureDom, measureFigma, variantProps, withInstanceProps, type Row } from "./compare";

/* Read when the tests run, not when they are listed (listing can happen
   before global-setup.ts has written the cache). */
let cached: Cache | undefined;
const figmaCache = () => (cached ??= JSON.parse(readFileSync(CACHE, "utf8")) as Cache);
const missing: { entries: { component: string; breakpoints: string[]; drift: string }[] } =
  JSON.parse(readFileSync("tests/figma/missing-in-figma.json", "utf8"));
const driftLog = readFileSync("docs/figma-drift-log.md", "utf8").split("\n");

const widths = [
  { width: 1280, mode: "Desktop" },
  { width: 640, mode: "Tablet" },
  { width: 320, mode: "Mobile" },
] as const;

type Result = { title: string; page?: string; width?: number; rows: Row[]; notes: string[] };
const resultFile = () => `figma-report/results/${test.info().testId}.json`;
function record(result: Result) {
  mkdirSync("figma-report/results", { recursive: true });
  writeFileSync(resultFile(), JSON.stringify(result));
  expect(result.rows, `${result.rows.length} difference(s) from Figma: see figma-report/summary.md`).toEqual([]);
}

/* A test that stops before record() (a timeout, a page that won't load,
   an image that never fades in) still shows as a failure in the summary. */
test.afterEach(async ({}, info) => {
  if (info.status === info.expectedStatus || existsSync(resultFile())) return;
  mkdirSync("figma-report/results", { recursive: true });
  writeFileSync(resultFile(), JSON.stringify({
    title: info.title, rows: [{ block: "test", property: "did not finish", figma: "—", code: (info.error?.message ?? info.status ?? "").split("\n")[0] }], notes: [],
  }));
});

/* A block is named by its main component (the component set's name, or the
   component's own), not by its layer name: instances are often renamed in the
   design file (a Quote called "Outcome statement"). Each block's data-figma
   in code is that component name. */
function blockName(n: Node): string {
  const c = n.componentId ? figmaCache().components[n.componentId] : undefined;
  if (!c) return n.name;
  if (c.setId) return figmaCache().setNames?.[c.setId] ?? figmaCache().sets[c.setId]?.name ?? n.name;
  return c.name;
}

async function setTheme(page: Page, theme: string) {
  await page.evaluate(async t => {
    if (document.documentElement.dataset.theme === t) return;
    document.documentElement.dataset.theme = t;
    // Let the theme cross-fade finish before measuring colours
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    await Promise.all(document.getAnimations().map(a => a.finished.catch(() => {})));
  }, theme);
}

test("Figma can be read: frames, components and variables", () => {
  record({ title: "Figma file", rows: figmaCache().errors.map(e => ({ block: "Figma", property: "read", figma: e, code: "—" })), notes: figmaCache().warnings });
});

test("every missing Tablet/Mobile variant is logged in the drift log", () => {
  const rows: Row[] = missing.entries
    .filter(e => !driftLog.some(l => l.includes(e.drift) && l.includes(e.component)))
    .map(e => ({ block: e.component, property: "drift log", figma: `"${e.drift}" line naming ${e.component}`, code: "not found in docs/figma-drift-log.md" }));
  record({ title: "Missing variants log", rows, notes: [] });
});

for (const { width, mode } of widths) {
  test(`Responsive variables at ${width}px (${mode})`, async ({ page }) => {
    test.skip(!figmaCache().responsive, "Library variables could not be read (reported by the first test)");
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const names = figmaCache().responsive!.map(v => v.cssVar).filter((v): v is string => !!v);
    const code: Record<string, string> = await page.evaluate(ns =>
      Object.fromEntries(ns.map(n => [n, getComputedStyle(document.documentElement).getPropertyValue(n).trim()])), names);
    const rows: Row[] = [];
    for (const v of figmaCache().responsive!) {
      if (!(mode in v.values)) continue; // mode names didn't match: reported once by the first test
      const figma = v.values[mode];
      if (typeof figma !== "number") continue; // only number variables have a CSS value (Screen/Device is a label)
      if (!v.cssVar) { rows.push({ block: "Responsive", property: v.name, figma: String(figma), code: "no code name set on the Figma variable" }); continue; }
      const value = code[v.cssVar];
      if (!value) { rows.push({ block: "Responsive", property: `${v.name} (${v.cssVar})`, figma: String(figma), code: "not defined in tokens.css" }); continue; }
      const n = parseFloat(value) * (value.endsWith("rem") ? 16 : 1);
      const same = typeof figma === "number" ? Math.abs(n - figma) < 0.01 : value.replace(/["']/g, "") === String(figma);
      if (!same) rows.push({ block: "Responsive", property: `${v.name} (${v.cssVar})`, figma: String(figma), code: value });
    }
    record({ title: `Responsive variables ${width}`, width, rows, notes: [] });
  });
}

for (const { name, path } of pages.filter(p => !p.path.includes("?"))) {
  for (const { width, mode } of widths) {
    test(`${name} at ${width}px matches Figma (${mode})`, async ({ page }) => {
      const rows: Row[] = [];
      const notes: string[] = [];
      const done = () => record({ title: `${name} ${width}`, page: path, width, rows, notes });
      const frame = figmaCache().frames[path];
      if (!frame) {
        rows.push({ block: "page", property: "Desktop frame", figma: `no frame named ${path}`, code: path });
        return done();
      }

      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await settle(page);

      // Blocks in code: every shown [data-figma] element, in document order
      const dom: { name: string; index: number }[] = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("[data-figma]")]
          .map((el, index) => ({ name: el.dataset.figma!, index, shown: el.getClientRects().length > 0 && !el.closest("[hidden]") }))
          .filter(b => b.shown).map(({ name, index }) => ({ name, index })));
      const figma = figmaBlocks(frame.node);

      const fNames = figma.map(blockName), cNames = dom.map(b => b.name);
      if (fNames.join("|") !== cNames.join("|")) {
        rows.push({ block: "page", property: "block order", figma: fNames.join(" → "), code: cNames.join(" → ") });
      }

      // Pair each Figma block with the next code block of the same name
      let from = 0;
      for (const block of figma) {
        const name = blockName(block);
        const at = dom.findIndex((b, i) => i >= from && b.name === name);
        if (at < 0) continue; // already reported in block order
        from = at + 1;
        const index = dom[at].index;

        let target: Node | null = block;
        // Everything is resolved in the page's theme, variants included
        const theme = frame.theme;
        if (mode !== "Desktop") {
          target = null;
          const component = block.componentId ? figmaCache().components[block.componentId] : undefined;
          const set = component?.setId ? figmaCache().sets[component.setId] : undefined;
          const own = component ? variantProps(component.name) : {};
          const key = BREAKPOINT_PROPS.find(k => own[k]);
          if (set && key) {
            const variant = set.node.children?.find(v => {
              const p = variantProps(v.name);
              return p[key] === mode && Object.entries(own).every(([k, val]) => k === key || p[k] === val);
            });
            if (variant) {
              // The page's own variant, so the page's text colour overrides carry over (see withInstanceProps)
              const main = set.node.children?.find(v => v.id === block.componentId);
              const carried: string[] = [];
              target = withInstanceProps(variant, block, main, carried);
              notes.push(...carried.map(n => `${name}: ${n}`));
            }
          }
          if (!target) {
            const componentName = set?.name ?? component?.name ?? name;
            const logged = missing.entries.find(e => e.component === componentName && e.breakpoints.includes(mode.toLowerCase()));
            if (logged) notes.push(`${name}: no ${mode} variant in Figma (logged in the drift log).`);
            else rows.push({ block: name, property: `${mode} variant`, figma: `${componentName} has no ${mode} variant`, code: "not logged in tests/figma/missing-in-figma.json and the drift log" });
            continue;
          }
        }

        await setTheme(page, theme);
        const contentWidth = width - 2 * (mode === "Tablet" ? 24 : 20); // screen margins (Layout rules)
        const sectionLike = await page.evaluate(isSectionLike, index);
        const opts = { sectionLike, theme, colours: figmaCache().colours, mode, sizes: figmaCache().sizes };
        const f = mode === "Desktop" ? measureFigma(target, { ...opts, origin: frame.node }) : measureFigma(target, { ...opts, maxWidth: contentWidth });
        if (f.unresolvedSizes) notes.push(`${name}: ${f.unresolvedSizes} Figma font size(s) bound to a variable not found in the DC Design System library; used Figma's own value.`);
        if (f.unresolved) notes.push(`${name}: ${f.unresolved} Figma colour(s) bound to a variable not found in the DC Design System library; used Figma's own value.`);
        const c = await page.evaluate(measureDom, index);
        if (c.placeholders) notes.push(`${name}: ${c.placeholders} image placeholder(s) in code (no image supplied yet) not compared.`);
        if (name === "Contact") {
          // The default state the page shows: which office tab is selected
          const codeTab = await page.evaluate(i => document.querySelectorAll("[data-figma]")[i].querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim() ?? "", index);
          const findTeam = (n: Node): Node | undefined => n.name === "Team Section" && n.type === "INSTANCE" ? n : n.children?.map(findTeam).find(Boolean);
          const team = findTeam(target);
          const figmaTab = team?.componentId ? variantProps(figmaCache().components[team.componentId]?.name ?? "").Location : undefined;
          notes.push(`Contact: compared in its default state, the ${codeTab || "first"} tab (Figma Team Section Location=${figmaTab ?? "unknown"}).`);
          const abbrev: Record<string, string> = { "New Zealand": "NZ", Australia: "AU", Singapore: "SG", "Hong Kong": "HK" };
          if (figmaTab && codeTab && abbrev[codeTab] !== figmaTab) rows.push({ block: "Contact", property: "default tab", figma: figmaTab, code: codeTab });
        }
        rows.push(...diff(name, f, c));
        const fam = f.families.filter(x => !c.families.includes(x));
        if (fam.length) notes.push(`${name}: Figma font ${fam.join(", ")}, code ${c.families.join(", ")} (documented stand-in, not compared).`);
      }
      done();
    });
  }
}
