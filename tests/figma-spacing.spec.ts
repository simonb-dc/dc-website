import { test, expect, type Page } from "@playwright/test";
import { diff, measureDom, measureFigma, type Measure, type Row } from "./figma/compare";
import * as before from "./fixtures/compare-before";
import type { Node } from "./figma/figma-api";

/* The Figma match compares spacing like with like (tests/figma/compare.ts:
   each value has a kind, and each Figma frame meets the code element holding
   the same text). The comparator it replaced pooled every padding and gap of
   a block into one set per side (tests/fixtures/compare-before.ts, frozen).
   These fixtures run both on the same Figma JSON and the same HTML, to show
   what the new one finds that the old one missed, and that every value the
   old one compared is still compared. No Figma token needed. */

const textStyles = { "S:b": "Body" };
// The same text style on both sides (the code's p below), so only spacing differs
const body = { fontFamily: "monospace", fontSize: 16, fontWeight: 400, lineHeightPx: 20, lineHeightUnit: "PIXELS", letterSpacing: 0 };
type Box = { x: number; y: number; width: number; height: number };
const text = (id: string, b: Box, extra: Partial<Node> = {}): Node =>
  ({ id, name: id, type: "TEXT", absoluteBoundingBox: b, styles: { text: "S:b" }, characters: id, style: body, ...extra });
const frame = (id: string, b: Box, layout: Partial<Node>, children: Node[]): Node =>
  ({ id, name: id, type: "FRAME", absoluteBoundingBox: b, ...layout, children });
/* Each fixture's block holds one frame, so the block's own gap spaces nothing
   and only the nested spacing is compared (as in Footer › Logo + Links). */
const block = (inner: Node): Node => frame("Block", { x: 0, y: 0, width: 260, height: 400 }, { layoutMode: "VERTICAL", itemSpacing: 0 }, [inner]);
const at = (x: number, y: number, width = 100): Box => ({ x, y, width, height: 20 });
const p = (n: number, w = 100) => Array.from({ length: n }, () => `<p class="t-body" style="margin:0;width:${w}px;height:20px;font:16px/20px monospace">x</p>`).join("");
const html = (inner: string) => `<div data-figma="Block" style="width:260px;display:flex;flex-direction:column">${inner}</div>`;

const fig = (n: Node, m: typeof measureFigma) => m(n, { sectionLike: false, theme: "dark", colours: {}, maxWidth: 400, textStyles });
async function run(page: Page, figmaNode: Node, code: string) {
  await page.setContent(`<!doctype html><body style="margin:0">${html(code)}</body>`);
  const now = { figma: fig(figmaNode, measureFigma), code: await page.evaluate(measureDom, 0) };
  const old = { figma: fig(figmaNode, before.measureFigma as never) as unknown as Measure, code: (await page.evaluate(before.measureDom, 0)) as unknown as Measure };
  const spacing = (rows: Row[]) => rows.filter(r => /padding|gap|spacing|columns/.test(r.property));
  return {
    now, old,
    newRows: spacing(diff("Block", now.figma, now.code)),
    oldRows: spacing(before.diff("Block", old.figma as never, old.code as never) as Row[]),
  };
}
/* Coverage: every value the old check compared on a side is a value the new
   check compares on that side (a record of that side holds it). */
const oldValues = (m: Measure) => Object.keys(m.sets.spacing).map(v => parseFloat(v)).sort((a, b) => a - b);
const newValues = (m: Measure) => [...new Set(m.records.flatMap(rec => Object.entries(rec.vals).filter(([k]) => k !== "columns").map(([, v]) => v as number)))].sort((a, b) => a - b);
/* The only values the new check leaves out are gaps that space nothing,
   named by each test (spacesNothing). */
function covers(r: Awaited<ReturnType<typeof run>>, spacesNothing: { figma?: number[]; code?: number[] } = {}) {
  for (const side of ["figma", "code"] as const) {
    const missing = oldValues(r.old[side]).filter(v => !newValues(r.now[side]).includes(v));
    expect(missing, `${side}: values the old check compared that the new one doesn't`).toEqual(spacesNothing[side] ?? []);
  }
}

test("identical spacing: neither check reports anything", async ({ page }) => {
  const f = block(frame("Inner", { x: 0, y: 0, width: 260, height: 100 }, { layoutMode: "VERTICAL", paddingTop: 16, itemSpacing: 24 }, [text("a", at(0, 16)), text("b", at(0, 60))]));
  const r = await run(page, f, `<div style="display:flex;flex-direction:column;padding-top:16px;gap:24px">${p(2)}</div>`);
  expect(r.oldRows).toEqual([]);
  expect(r.newRows).toEqual([]);
  covers(r);
});

test("padding and gap swapped (Footer › Logo + Links: top padding Spacing/sm): the old check's pooled sets hide it", async ({ page }) => {
  const f = block(frame("Inner", { x: 0, y: 0, width: 260, height: 100 }, { layoutMode: "VERTICAL", paddingTop: 32, itemSpacing: 24 }, [text("a", at(0, 32)), text("b", at(0, 76))]));
  const r = await run(page, f, `<div style="display:flex;flex-direction:column;padding-top:24px;gap:32px">${p(2)}</div>`);
  // Old: {24, 32} on both sides, so nothing
  expect(r.oldRows).toEqual([]);
  expect(r.newRows.map(x => [x.property, x.figma, x.code].join(" | "))).toEqual([
    "padding top | 32px (Block › Inner) | 24px (div)",
    "vertical gap | 24px (Block › Inner) | 32px (div)",
  ]);
  covers(r);
});

test("row and column gaps swapped in a wrapping row: the old check can't tell the axes apart", async ({ page }) => {
  // Two per line on both sides: Figma gap 12 across, 48 between lines; code 48 across, 12 between lines
  const kids = [text("a", at(0, 0)), text("b", at(112, 0)), text("c", at(0, 68)), text("d", at(112, 68))];
  const f = block(frame("Row", { x: 0, y: 0, width: 260, height: 88 }, { layoutMode: "HORIZONTAL", layoutWrap: "WRAP", itemSpacing: 12, counterAxisSpacing: 48 }, kids));
  const r = await run(page, f, `<div style="display:flex;flex-wrap:wrap;column-gap:48px;row-gap:12px">${p(4)}</div>`);
  expect(r.oldRows).toEqual([]);
  expect(r.newRows.map(x => [x.property, x.figma, x.code].join(" | "))).toEqual([
    "horizontal gap | 12px (Block › Row) | 48px (div)",
    "wrap gap | 48px (Block › Row) | 12px (div)",
  ]);
  covers(r);
});

test("one column in Figma, two in code (Image Grid Mobile): the old check sees the same two gaps", async ({ page }) => {
  const kids = [0, 1, 2, 3].map(i => text(`t${i}`, at(0, i * 68, 260)));
  const f = block(frame("Grid", { x: 0, y: 0, width: 260, height: 224 }, { layoutMode: "GRID", gridColumnCount: 1, gridRowGap: 48, gridColumnGap: 12 }, kids));
  const r = await run(page, f, `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));row-gap:48px;column-gap:12px">${p(4, 124)}</div>`);
  expect(r.oldRows).toEqual([]);
  // Figma draws no two items side by side, so its column gap spaces nothing; code draws two per row
  expect(r.newRows.map(x => [x.property, x.figma, x.code].join(" | "))).toEqual([
    "columns | 1 (Block › Grid) | 2 (div)",
    "spacing | — | horizontal 12px (horizontal gap: div)",
  ]);
  // Figma's column gap: one column, so nothing sits side by side
  covers(r, { figma: [12] });
});

test("a gap with one item spaces nothing (Staff Grid › Secondary with Location hidden): no longer reported", async ({ page }) => {
  // Figma: a frame with gap 8 holding one visible text (the other hidden); code: gap 10 around one element
  const inner = frame("Secondary", { x: 0, y: 0, width: 260, height: 20 }, { layoutMode: "VERTICAL", itemSpacing: 8 }, [text("a", at(0, 0)), text("Location", at(0, 28), { visible: false })]);
  const r = await run(page, block(inner), `<div style="display:flex;flex-direction:column;gap:10px">${p(1)}</div>`);
  // Old: a single text counted as spaced, so 8 vs 10, though nothing on screen is 8 or 10 apart
  expect(r.oldRows.map(x => [x.property, x.figma, x.code].join(" | "))).toEqual(["spacing | 8px (Block › Secondary) | 10px (div)"]);
  expect(r.newRows).toEqual([]);
  covers(r, { figma: [8], code: [10] });
});

test("a single Figma text with several paragraphs still has its gap compared (Text Column)", async ({ page }) => {
  const inner = frame("Content", { x: 0, y: 0, width: 260, height: 100 }, { layoutMode: "VERTICAL", itemSpacing: 8 }, [text("a", at(0, 0), { characters: "One\nTwo" })]);
  const r = await run(page, block(inner), `<div style="display:flex;flex-direction:column;gap:6px">${p(2)}</div>`);
  // One Figma text against two code elements: no layer pairs with the div, so the value is compared by axis
  expect(r.newRows.map(x => [x.property, x.figma, x.code].join(" | "))).toEqual(["spacing | vertical 8px (vertical gap: Block › Content) | vertical 6px (vertical gap: div)"]);
  covers(r);
});
