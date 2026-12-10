import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { parseCss, readMarkup, loadSiteCss, findOrderDependencies, findUnloadedStyles, specificity } from "../scripts/css-cascade.mjs";

/* The CSS architecture (docs/css-architecture.md): each component loads its own stylesheet, so the
   order of stylesheets on a page is not fixed. These checks read the source (no browser, no build):
   - no two rules in different files can style one element with one property at the same
     specificity in the same cascade layer (the result would depend on load order);
   - every element's styles load wherever the element is rendered. */

const root = process.cwd();

test("no rule depends on the order the stylesheets load in", () => {
  const found = findOrderDependencies(loadSiteCss(root), readMarkup(`${root}/src`));
  const lines = found.map(([a, b]) => `${a.prop}: ${a.file} "${a.selector}" vs ${b.file} "${b.selector}"`);
  expect(lines, "same layer, same specificity, different files: move one rule into the other's file, or make the intended winner more specific").toEqual([]);
});

test("every element's styles are loaded wherever it is rendered", () => {
  expect(findUnloadedStyles(root), "import the stylesheet in the component that renders the class").toEqual([]);
});

test("the cascade layer order is declared once, the same in global.css and the inline head style", () => {
  const order = (s: string) => (s.match(/@layer\s+([\w\s,-]+);/) || [])[1]?.replace(/\s+/g, "");
  const layout = readFileSync("src/layouts/BaseLayout.astro", "utf8");
  const global = readFileSync("src/styles/global.css", "utf8");
  expect(order(global)).toBe("base,components,pages,motion,gallery");
  expect(order(layout.match(/<style is:inline>([^<]*)<\/style>/)?.[1] || "")).toBe(order(global));
});

// The checker itself, on small examples against the real markup.
test.describe("checker", () => {
  const markup = readMarkup(`${root}/src`);
  const sheets = (...files: [string, string][]) => {
    const parsed = { decls: [] as any[], layerOrder: ["base", "components", "pages", "motion", "gallery"] };
    for (const [name, css] of files) parseCss(css, { file: name, group: name, start: parsed.decls.length }, parsed);
    return parsed;
  };

  test("finds two files that set one property on one element at the same specificity", () => {
    const found = findOrderDependencies(sheets(["a.css", "@layer components{.tag{color:red}}"], ["b.css", "@layer components{.tag{color:blue}}"]), markup);
    expect(found.length).toBe(1);
  });
  test("ignores the pair when layer, specificity, value or element tells them apart", () => {
    const cases: [string, string][][] = [
      [["a.css", "@layer base{.tag{color:red}}"], ["b.css", "@layer components{.tag{color:blue}}"]],
      [["a.css", "@layer components{.tag{color:red}}"], ["b.css", "@layer components{.tags .tag{color:blue}}"]],
      [["a.css", "@layer components{.tag{color:red}}"], ["b.css", "@layer components{.tag{color:red}}"]],
      [["a.css", "@layer components{.tag{color:red}}"], ["b.css", "@layer components{.footer__inner{color:blue}}"]],
      [["a.css", "@layer components{.logo svg{width:1px}}"], ["b.css", "@layer components{.arrow svg{width:2px}}"]],
      [["a.css", "@layer components{@media (hover:hover){.tag{color:red}}}"], ["b.css", "@layer components{@media (hover:none){.tag{color:blue}}}"]],
    ];
    for (const files of cases) expect(findOrderDependencies(sheets(...files), markup), JSON.stringify(files)).toEqual([]);
  });
  test("specificity", () => {
    expect(specificity(".a .b")).toEqual([0, 2, 0]);
    expect(specificity(".a:not(.b) li")).toEqual([0, 2, 1]);
    expect(specificity(":where(.a) .b")).toEqual([0, 1, 0]);
    expect(specificity(".a::before")).toEqual([0, 1, 1]);
    expect(specificity('.a[aria-current="page"]')).toEqual([0, 2, 0]);
  });
});
