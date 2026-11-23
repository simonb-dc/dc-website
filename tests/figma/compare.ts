/* What the Figma match check compares, read the same way from a Figma node
   and from a built page element.

   Per block: block x and width, content x and width (Sections and full-width
   bars: Figma draws a 1216 instance with narrower content inside), padding,
   gap, corner radius, and a fixed height.
   Per block, the set of values used anywhere inside it: text styles (size,
   line height, letter spacing, weight), text colours, fills, border colours,
   spacing (paddings and fixed gaps) and corner radii. Each value carries where
   it came from (Figma layer, code element), so a leftover can be traced.

   Not compared: text content (Figma copy is partly placeholder), heights that
   follow the copy, and font family (Inter stands in for Matter; see CLAUDE.md). */
import type { Node, Paint, TypeStyle } from "./figma-api";

/** value → where it was first seen */
export type ValueSet = Record<string, string>;
export type Measure = {
  x: number | null; width: number | null;
  /** Union of the content (Figma: visible children; code: .section__content / .wrap). Null when not compared. */
  contentX: number | null; contentWidth: number | null;
  height: number | null;
  paddingTop: number; paddingBottom: number;
  /** Null for Sections and full-width bars, whose side position is covered by the content box */
  paddingLeft: number | null; paddingRight: number | null;
  /** Figma: fixed itemSpacing (null for auto / space-between) and its axis. Code: row and column gaps. */
  gap: number | null; axis?: "row" | "column"; rowGap?: number; columnGap?: number;
  radius: string;
  sets: Record<SetName, ValueSet>;
  families: string[];
  /** Figma colours bound to a variable that the library table could not resolve */
  unresolved?: number;
};
export const SET_NAMES = ["text styles", "text colours", "fills", "border colours", "spacing", "corner radii"] as const;
export type SetName = (typeof SET_NAMES)[number];
export type Row = { block: string; property: string; figma: string; code: string };
/** Library colour variables, by variable key and by id: hex per theme */
export type ColourTable = Record<string, { light?: string; dark?: string }>;

/** Half-pixel rounding: the comparison tolerance */
export const r = (n: number) => Math.round(n * 2) / 2;

export function hex(c: { r: number; g: number; b: number; a: number }, opacity = 1) {
  const h = (v: number) => Math.round(v * 255).toString(16).padStart(2, "0").toUpperCase();
  const a = c.a * opacity;
  return `#${h(c.r)}${h(c.g)}${h(c.b)}${a < 0.999 ? h(a) : ""}`;
}
export const styleKey = (s: TypeStyle) => `${r(s.fontSize ?? 0)}px / ${r(s.lineHeightPx ?? 0)}px / ${r(s.letterSpacing ?? 0)}px / ${s.fontWeight ?? 400}`;
/** A radius of at least half the shorter side draws a pill, whatever the number (Figma 300, code 999) */
const radiusKey = (v: number, w: number, h: number) => (v >= Math.min(w, h) / 2 - 0.5 ? "pill" : `${r(v)}px`);

/** "VariableID:<key>/<id>" (from a library) or "VariableID:<id>" (local) → table entry */
function lookup(colours: ColourTable, id: string) {
  const body = id.replace(/^VariableID:/, "");
  const key = body.includes("/") ? body.split("/")[0] : null;
  return (key && colours[key]) || colours[id] || colours[`VariableID:${body.split("/").pop()}`];
}

export type FigmaOptions = {
  /** The page frame (for x); omitted for a component variant */
  origin?: Node;
  /** 640 / 320: a variant is drawn at any width on the Components canvas, so its
     width and height are compared only when fixed and within the screen's content width */
  maxWidth?: number;
  /** Sections and full-width bars: compare the content box, not side padding */
  sectionLike: boolean;
  /** The page's theme: bound colours are resolved in this mode */
  theme: string;
  colours: ColourTable;
};

/* Figma side. */
export function measureFigma(node: Node, o: FigmaOptions): Measure {
  const box = node.absoluteBoundingBox!;
  const sets: Record<SetName, ValueSet> = Object.fromEntries(SET_NAMES.map(n => [n, {}])) as never;
  const add = (set: SetName, value: string, from: string) => { sets[set][value] ??= from; };
  const families = new Set<string>();
  let unresolved = 0;
  const colour = (p: Paint): string | null => {
    if (p.type !== "SOLID" || p.visible === false || !p.color || p.opacity === 0) return null;
    const bound = p.boundVariables?.color?.id;
    if (bound) {
      const entry = lookup(o.colours, bound);
      const value = entry?.[o.theme as "light" | "dark"];
      if (value) return p.opacity !== undefined && p.opacity < 1 ? value.slice(0, 7) + Math.round(p.opacity * 255).toString(16).padStart(2, "0").toUpperCase() : value;
      unresolved++;
    }
    return hex(p.color, p.opacity ?? 1);
  };
  const colours = (paints?: Paint[]) => (paints ?? []).map(colour).filter((c): c is string => !!c);
  const overlaps = (a: Node["absoluteBoundingBox"], b: Node["absoluteBoundingBox"]) =>
    !a || !b || (a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height);

  const walk = (n: Node, parent: Node | null, clip: Node["absoluteBoundingBox"] | null) => {
    if (n.visible === false || n.opacity === 0) return;
    if (n.type === "COMPONENT_SET") return; // variants that aren't in use
    const b = n.absoluteBoundingBox;
    if (b && (b.width <= 0 || b.height <= 0)) return;
    if (clip && b && !overlaps(b, clip)) return; // entirely outside a clipping parent
    const from = parent && parent !== node ? `${parent.name} › ${n.name}` : n.name;
    if (n.type === "TEXT" && n.style) {
      add("text styles", styleKey(n.style), from);
      if (n.style.fontFamily) families.add(n.style.fontFamily);
      colours(n.fills).forEach(c => add("text colours", c, from));
      for (const ov of Object.values(n.styleOverrideTable ?? {})) {
        add("text styles", styleKey({ ...n.style, ...ov }), from);
        colours(ov.fills).forEach(c => add("text colours", c, from));
      }
    } else if (["FRAME", "INSTANCE", "COMPONENT", "RECTANGLE"].includes(n.type) && b) {
      colours(n.fills).forEach(c => add("fills", c, from));
      if ((n.strokeWeight ?? 0) > 0) colours(n.strokes).forEach(c => add("border colours", c, from));
      (n.rectangleCornerRadii ?? [n.cornerRadius ?? 0]).forEach(v => v > 0 && add("corner radii", radiusKey(v, b.width, b.height), from));
      if (n.layoutMode && n.layoutMode !== "NONE") {
        const gaps = [
          n.primaryAxisAlignItems === "SPACE_BETWEEN" ? 0 : n.itemSpacing, // auto gap: not a value
          n.layoutWrap === "WRAP" && n.counterAxisAlignContent !== "SPACE_BETWEEN" ? n.counterAxisSpacing : 0,
        ];
        [n.paddingTop, n.paddingBottom, n.paddingLeft, n.paddingRight, ...gaps]
          .forEach(v => v && v > 0 && add("spacing", `${r(v)}px`, from));
      }
    }
    const nextClip = n.clipsContent && b ? b : clip;
    // Slot contents (Grid columns) are blocks of their own, measured separately
    n.children?.filter(c => c.type !== "SLOT").forEach(c => walk(c, n, nextClip));
  };
  walk(node, null, null);

  const sized = o.maxWidth === undefined || (node.layoutSizingHorizontal === "FIXED" && box.width <= o.maxWidth);
  const auto = node.layoutMode && node.layoutMode !== "NONE";
  const ox = o.origin?.absoluteBoundingBox!.x;
  // Content box: the union of the visible children
  const kids = (node.children ?? []).filter(c => c.visible !== false && c.absoluteBoundingBox && c.absoluteBoundingBox.width > 0).map(c => c.absoluteBoundingBox!);
  const left = kids.length ? Math.min(...kids.map(k => k.x)) : box.x;
  const right = kids.length ? Math.max(...kids.map(k => k.x + k.width)) : box.x + box.width;
  return {
    x: ox !== undefined ? r(box.x - ox) : null,
    width: sized ? r(box.width) : null,
    contentX: o.sectionLike && ox !== undefined ? r(left - ox) : null,
    contentWidth: o.sectionLike && sized ? r(right - left) : null,
    height: sized && node.layoutSizingVertical === "FIXED" ? r(box.height) : null,
    paddingTop: node.paddingTop ?? 0, paddingBottom: node.paddingBottom ?? 0,
    paddingLeft: o.sectionLike ? null : node.paddingLeft ?? 0,
    paddingRight: o.sectionLike ? null : node.paddingRight ?? 0,
    gap: auto && node.primaryAxisAlignItems !== "SPACE_BETWEEN" ? node.itemSpacing ?? 0 : null,
    axis: node.layoutMode === "HORIZONTAL" ? "row" : "column",
    radius: radiusKey(node.cornerRadius ?? 0, box.width, box.height),
    sets, families: [...families], unresolved,
  };
}

/* Code side. Runs in the browser (page.evaluate), so it must be self-contained.
   A Section or a full-width bar (Nav, Footer: .page > .wrap) is measured like
   its Figma instance: the block box is the element minus its side padding (the
   screen margin), and the content box is .section__content or .wrap. */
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
  const radiusKey = (v: number, w: number, h: number) => (v >= Math.min(w, h) / 2 - 0.5 ? "pill" : `${r(v)}px`);
  const shown = (e: Element) => {
    const s = getComputedStyle(e);
    if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0") return false;
    if (s.position === "absolute" && s.getPropertyValue("clip") === "rect(0px, 0px, 0px, 0px)") return false; // visually hidden
    if (s.clipPath === "inset(50%)") return false;
    return e.getClientRects().length > 0;
  };
  const label = (e: Element) => e.tagName.toLowerCase() + (e.classList[0] ? `.${e.classList[0]}` : "");
  /* The line height the browser draws: a hidden one-line probe styled like the
     element, so "normal" becomes the real number rather than a guess. */
  const lineHeight = (e: Element, s: CSSStyleDeclaration) => {
    if (s.lineHeight !== "normal") return px(s.lineHeight);
    const probe = document.createElement("span");
    probe.textContent = "Hg";
    probe.style.cssText = "position:absolute;visibility:hidden;display:block;white-space:nowrap;font:inherit;line-height:inherit;letter-spacing:inherit;padding:0;border:0;margin:0";
    e.appendChild(probe);
    const h = probe.getBoundingClientRect().height;
    probe.remove();
    return h;
  };
  /* A photo or video that fully covers its frame hides the frame's placeholder colour */
  const covered = (e: Element) => {
    const b = e.getBoundingClientRect();
    return [...e.querySelectorAll("img, video")].some(m => {
      const c = m.getBoundingClientRect();
      return c.left <= b.left + 1 && c.top <= b.top + 1 && c.right >= b.right - 1 && c.bottom >= b.bottom - 1;
    });
  };
  const sets: Record<string, Record<string, string>> = {
    "text styles": {}, "text colours": {}, fills: {}, "border colours": {}, spacing: {}, "corner radii": {},
  };
  const add = (set: string, value: string, from: string) => { sets[set][value] ??= from; };
  const families = new Set<string>();
  const visit = (e: Element) => {
    if (e !== el && e.hasAttribute("data-figma")) return; // a block of its own
    if (!shown(e)) return;
    const s = getComputedStyle(e);
    const from = label(e);
    const b = e.getBoundingClientRect();
    const hasText = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim());
    if (hasText) {
      const ls = s.letterSpacing === "normal" ? 0 : px(s.letterSpacing);
      add("text styles", `${r(px(s.fontSize))}px / ${r(lineHeight(e, s))}px / ${r(ls)}px / ${s.fontWeight}`, from);
      const c = toHex(s.color); if (c) add("text colours", c, from);
      families.add(s.fontFamily.split(",")[0].replace(/["']/g, "").trim());
    }
    const bg = toHex(s.backgroundColor); if (bg && !covered(e)) add("fills", bg, from);
    for (const side of ["top", "right", "bottom", "left"]) {
      if (px(s.getPropertyValue(`border-${side}-width`)) > 0) {
        const c = toHex(s.getPropertyValue(`border-${side}-color`)); if (c) add("border colours", c, from);
      }
    }
    // The root's side padding is the screen margin, outside the Figma block
    const sides = e === el ? [] : [s.paddingLeft, s.paddingRight];
    const gaps = s.justifyContent.includes("space-") ? [] : [s.rowGap, s.columnGap];
    for (const v of [s.paddingTop, s.paddingBottom, ...sides, ...gaps]) {
      if (v.endsWith("px") && px(v) > 0) add("spacing", `${r(px(v))}px`, from);
    }
    for (const v of [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius]) {
      if (v.endsWith("px") && px(v) > 0) add("corner radii", radiusKey(px(v), b.width, b.height), from);
    }
    [...e.children].forEach(visit);
  };
  visit(el);

  const inner = el.querySelector(":scope > .section__content, :scope > .wrap") as HTMLElement | null;
  const sectionLike = !!inner;
  const outer = getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  const left = rect.left + window.scrollX + (sectionLike ? px(outer.paddingLeft) : 0);
  const width = rect.width - (sectionLike ? px(outer.paddingLeft) + px(outer.paddingRight) : 0);
  const box = inner ?? el;
  const bs = getComputedStyle(box), br = box.getBoundingClientRect();
  return {
    x: r(left), width: r(width),
    contentX: sectionLike ? r(br.left + window.scrollX) : null,
    contentWidth: sectionLike ? r(br.width) : null,
    height: r(rect.height),
    paddingTop: px(outer.paddingTop), paddingBottom: px(outer.paddingBottom),
    paddingLeft: sectionLike ? null : px(outer.paddingLeft), paddingRight: sectionLike ? null : px(outer.paddingRight),
    gap: null, rowGap: px(bs.rowGap), columnGap: px(bs.columnGap),
    radius: radiusKey(px(bs.borderTopLeftRadius), br.width, br.height),
    sets: sets as Record<SetName, Record<string, string>>,
    families: [...families],
  };
}

/** Is the code block a Section or a full-width bar? (Decides how Figma is measured.) */
export function isSectionLike(selectorIndex: number) {
  const el = document.querySelectorAll("[data-figma]")[selectorIndex];
  return !!el.querySelector(":scope > .section__content, :scope > .wrap");
}

/* Every difference between the two, as table rows. */
export function diff(block: string, figma: Measure, code: Measure): Row[] {
  const rows: Row[] = [];
  const num = (property: string, f: number | null, c: number | null | undefined) => {
    if (f === null || c === null || c === undefined) return;
    if (Math.abs(r(f) - r(c)) > 0.5) rows.push({ block, property, figma: `${r(f)}px`, code: `${r(c)}px` });
  };
  num("x", figma.x, code.x);
  num("width", figma.width, code.width);
  num("content x", figma.contentX, code.contentX);
  num("content width", figma.contentWidth, code.contentWidth);
  num("height (fixed in Figma)", figma.height, code.height);
  num("padding top", figma.paddingTop, code.paddingTop);
  num("padding bottom", figma.paddingBottom, code.paddingBottom);
  num("padding left", figma.paddingLeft, code.paddingLeft);
  num("padding right", figma.paddingRight, code.paddingRight);
  // A horizontal Figma row spaces items with the column gap, a vertical one with the row gap
  num("gap", figma.gap, figma.axis === "row" ? code.columnGap : code.rowGap);
  if (figma.radius !== code.radius) rows.push({ block, property: "corner radius", figma: figma.radius, code: code.radius });
  for (const name of SET_NAMES) {
    const f = figma.sets[name], c = code.sets[name];
    const onlyF = Object.keys(f).filter(v => !(v in c)).sort(), onlyC = Object.keys(c).filter(v => !(v in f)).sort();
    const show = (vs: string[], src: Record<string, string>) => vs.map(v => `${v} (${src[v]})`).join(", ") || "—";
    if (onlyF.length || onlyC.length) rows.push({ block, property: name, figma: show(onlyF, f), code: show(onlyC, c) });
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
