/* What the Figma match check compares, read the same way from a Figma node
   and from a built page element.

   Per block: x, width, padding, gap, corner radius, and a fixed height.
   Per block, the set of values used anywhere inside it: text styles (size,
   line height, letter spacing, weight), text colours, fills, border colours,
   spacing (paddings and gaps) and corner radii.

   Not compared: text content (Figma copy is partly placeholder), heights that
   follow the copy, and font family (Inter stands in for Matter; see CLAUDE.md). */
import type { Node, Paint, TypeStyle } from "./figma-api";

export type Measure = {
  x: number | null; width: number | null; height: number | null;
  paddingTop: number; paddingBottom: number; paddingLeft: number; paddingRight: number;
  /** Figma: itemSpacing and its axis. Code: the row and column gaps. */
  gap: number | null; axis?: "row" | "column"; rowGap?: number; columnGap?: number; radius: number;
  sets: Record<SetName, string[]>;
  families: string[];
};
export const SET_NAMES = ["text styles", "text colours", "fills", "border colours", "spacing", "corner radii"] as const;
export type SetName = (typeof SET_NAMES)[number];
export type Row = { block: string; property: string; figma: string; code: string };

/** Half-pixel rounding: the comparison tolerance */
export const r = (n: number) => Math.round(n * 2) / 2;

function hex(c: { r: number; g: number; b: number; a: number }, opacity = 1) {
  const h = (v: number) => Math.round(v * 255).toString(16).padStart(2, "0").toUpperCase();
  const a = c.a * opacity;
  return `#${h(c.r)}${h(c.g)}${h(c.b)}${a < 0.999 ? h(a) : ""}`;
}
const solid = (paints?: Paint[]) => (paints ?? []).filter(p => p.type === "SOLID" && p.visible !== false && p.color).map(p => hex(p.color!, p.opacity ?? 1));
export const styleKey = (s: TypeStyle) => `${r(s.fontSize ?? 0)}px / ${r(s.lineHeightPx ?? 0)}px / ${r(s.letterSpacing ?? 0)}px / ${s.fontWeight ?? 400}`;

/* Figma side. `origin` is the page frame (for x); null for a component variant. */
/* `maxWidth` (640 / 320 only): a variant is drawn at any width on the
   Components canvas, so its width and height are compared only when they are
   fixed and fit the screen's content width; otherwise they say nothing about
   the 640 / 320 layout. */
export function measureFigma(node: Node, origin: Node | null, maxWidth?: number): Measure {
  const box = node.absoluteBoundingBox!;
  const sets: Record<SetName, Set<string>> = Object.fromEntries(SET_NAMES.map(n => [n, new Set<string>()])) as never;
  const families = new Set<string>();
  const walk = (n: Node) => {
    if (n.visible === false || n.opacity === 0) return;
    if (n.type === "TEXT" && n.style) {
      sets["text styles"].add(styleKey(n.style));
      if (n.style.fontFamily) families.add(n.style.fontFamily);
      solid(n.fills).forEach(c => sets["text colours"].add(c));
      for (const o of Object.values(n.styleOverrideTable ?? {})) {
        sets["text styles"].add(styleKey({ ...n.style, ...o }));
        solid(o.fills).forEach(c => sets["text colours"].add(c));
      }
    } else if (["FRAME", "INSTANCE", "COMPONENT", "RECTANGLE"].includes(n.type)) {
      solid(n.fills).forEach(c => sets.fills.add(c));
      if ((n.strokeWeight ?? 0) > 0) solid(n.strokes).forEach(c => sets["border colours"].add(c));
      (n.rectangleCornerRadii ?? [n.cornerRadius ?? 0]).forEach(v => v > 0 && sets["corner radii"].add(`${r(v)}px`));
      if (n.layoutMode && n.layoutMode !== "NONE") {
        [n.paddingTop, n.paddingBottom, n.paddingLeft, n.paddingRight, n.itemSpacing, n.counterAxisSpacing]
          .forEach(v => v && v > 0 && sets.spacing.add(`${r(v)}px`));
      }
    }
    // Slot contents (Grid columns) are blocks of their own, measured separately
    n.children?.filter(c => c.type !== "SLOT").forEach(walk);
  };
  walk(node);
  const sized = maxWidth === undefined || (node.layoutSizingHorizontal === "FIXED" && box.width <= maxWidth);
  const auto = node.layoutMode && node.layoutMode !== "NONE";
  return {
    x: origin ? r(box.x - origin.absoluteBoundingBox!.x) : null,
    width: sized ? r(box.width) : null,
    height: sized && node.layoutSizingVertical === "FIXED" ? r(box.height) : null,
    paddingTop: node.paddingTop ?? 0, paddingBottom: node.paddingBottom ?? 0,
    paddingLeft: node.paddingLeft ?? 0, paddingRight: node.paddingRight ?? 0,
    gap: auto ? node.itemSpacing ?? 0 : null,
    axis: node.layoutMode === "HORIZONTAL" ? "row" : "column",
    radius: node.cornerRadius ?? 0,
    sets: Object.fromEntries(SET_NAMES.map(n => [n, [...sets[n]].sort()])) as Record<SetName, string[]>,
    families: [...families],
  };
}

/* Code side. Runs in the browser (page.evaluate), so it must be self-contained.
   Top and bottom padding are the block's own; x, width, side padding and gap
   are its content box's. */
export function measureDom(selectorIndex: number): Measure {
  const el = document.querySelectorAll("[data-figma]")[selectorIndex] as HTMLElement;
  const px = (v: string) => parseFloat(v) || 0;
  const r = (n: number) => Math.round(n * 2) / 2;
  const toHex = (c: string) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [R, G, B, A = "1"] = m[1].split(/[ ,/]+/).filter(Boolean);
    if (parseFloat(A) === 0) return null;
    const h = (v: number) => Math.round(v).toString(16).padStart(2, "0").toUpperCase();
    return `#${h(+R)}${h(+G)}${h(+B)}${parseFloat(A) < 0.999 ? h(parseFloat(A) * 255) : ""}`;
  };
  const shown = (e: Element) => {
    const s = getComputedStyle(e);
    if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0") return false;
    if (s.position === "absolute" && s.getPropertyValue("clip") === "rect(0px, 0px, 0px, 0px)") return false; // visually hidden
    if (s.clipPath === "inset(50%)") return false;
    return e.getClientRects().length > 0;
  };
  const sets: Record<string, Set<string>> = {
    "text styles": new Set(), "text colours": new Set(), fills: new Set(),
    "border colours": new Set(), spacing: new Set(), "corner radii": new Set(),
  };
  const families = new Set<string>();
  const visit = (e: Element) => {
    if (e !== el && e.hasAttribute("data-figma")) return; // a block of its own
    if (!shown(e)) return;
    const s = getComputedStyle(e);
    const hasText = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim());
    if (hasText) {
      const lh = s.lineHeight === "normal" ? 0 : px(s.lineHeight);
      const ls = s.letterSpacing === "normal" ? 0 : px(s.letterSpacing);
      sets["text styles"].add(`${r(px(s.fontSize))}px / ${r(lh)}px / ${r(ls)}px / ${s.fontWeight}`);
      const c = toHex(s.color); if (c) sets["text colours"].add(c);
      families.add(s.fontFamily.split(",")[0].replace(/["']/g, "").trim());
    }
    const bg = toHex(s.backgroundColor); if (bg) sets.fills.add(bg);
    for (const side of ["Top", "Right", "Bottom", "Left"]) {
      if (px(s.getPropertyValue(`border-${side.toLowerCase()}-width`)) > 0) {
        const c = toHex(s.getPropertyValue(`border-${side.toLowerCase()}-color`)); if (c) sets["border colours"].add(c);
      }
    }
    // The root's side padding is the screen margin, outside the Figma block
    const sides = e === el ? [] : [s.paddingLeft, s.paddingRight];
    for (const v of [s.paddingTop, s.paddingBottom, ...sides, s.rowGap, s.columnGap]) {
      if (v.endsWith("px") && px(v) > 0) sets.spacing.add(`${r(px(v))}px`);
    }
    for (const v of [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius]) {
      if (v.endsWith("px") && px(v) > 0) sets["corner radii"].add(`${r(px(v))}px`);
    }
    [...e.children].forEach(visit);
  };
  visit(el);

  /* Figma draws blocks inside the page margins, so a Section or a full-width
     bar (Nav, Footer: .page > .wrap) is measured by its inner content box. */
  const box = (el.querySelector(":scope > .section__content, :scope > .wrap") ?? el) as HTMLElement;
  const rect = box.getBoundingClientRect();
  const outer = getComputedStyle(el), inner = getComputedStyle(box);
  return {
    x: r(rect.left + window.scrollX),
    width: r(rect.width),
    height: r(el.getBoundingClientRect().height),
    paddingTop: px(outer.paddingTop), paddingBottom: px(outer.paddingBottom),
    paddingLeft: px(inner.paddingLeft), paddingRight: px(inner.paddingRight),
    gap: null, rowGap: px(inner.rowGap), columnGap: px(inner.columnGap),
    radius: px(inner.borderTopLeftRadius),
    sets: Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, [...v].sort()])) as Record<SetName, string[]>,
    families: [...families],
  };
}

/* Every difference between the two, as table rows. */
export function diff(block: string, figma: Measure, code: Measure): Row[] {
  const rows: Row[] = [];
  const num = (property: string, f: number | null, c: number | null) => {
    if (f === null || c === null) return;
    if (Math.abs(r(f) - r(c)) > 0.5) rows.push({ block, property, figma: `${r(f)}px`, code: `${r(c)}px` });
  };
  num("x", figma.x, code.x);
  num("width", figma.width, code.width);
  num("height (fixed in Figma)", figma.height, figma.height === null ? null : code.height);
  num("padding top", figma.paddingTop, code.paddingTop);
  num("padding bottom", figma.paddingBottom, code.paddingBottom);
  num("padding left", figma.paddingLeft, code.paddingLeft);
  num("padding right", figma.paddingRight, code.paddingRight);
  // A horizontal Figma row spaces items with the column gap, a vertical one with the row gap
  num("gap", figma.gap, figma.gap === null ? null : (figma.axis === "row" ? code.columnGap : code.rowGap) ?? null);
  num("corner radius", figma.radius, code.radius);
  for (const name of SET_NAMES) {
    const f = new Set(figma.sets[name]), c = new Set(code.sets[name]);
    const onlyF = [...f].filter(v => !c.has(v)), onlyC = [...c].filter(v => !f.has(v));
    if (onlyF.length || onlyC.length) rows.push({ block, property: name, figma: onlyF.join(", ") || "—", code: onlyC.join(", ") || "—" });
  }
  return rows;
}

/* The blocks of a page frame, in order: its visible instances, going into
   plain frames (such as Services "Content Carousels") and into slots of an
   instance (such as Grid 1x2 columns). Hidden layers (.Mobile Menu) are skipped. */
export function figmaBlocks(frame: Node): Node[] {
  const out: Node[] = [];
  const walk = (n: Node) => {
    for (const c of n.children ?? []) {
      if (c.visible === false) continue;
      if (c.type === "INSTANCE") {
        out.push(c);
        (c.children ?? []).filter(s => s.type === "SLOT").forEach(walk);
      } else if (["FRAME", "GROUP", "SECTION", "SLOT"].includes(c.type)) walk(c);
    }
  };
  walk(frame);
  return out;
}

/** "Breakpoint=Desktop, Service=Design" → { Breakpoint: "Desktop", Service: "Design" } */
export function variantProps(name: string): Record<string, string> {
  return Object.fromEntries(name.split(",").map(p => p.split("=").map(s => s.trim())).filter(p => p.length === 2));
}
export const BREAKPOINT_PROPS = ["Breakpoint", "Responsive"];
