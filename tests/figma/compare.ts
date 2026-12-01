/* What the Figma match check compares, read the same way from a Figma node
   and from a built page element.

   Per block: content x and width (Sections and full-width bars: the union of
   what sits inside them, on both sides), or x and width (other blocks);
   padding (a Figma block with none of its own uses its nested "Section", or,
   for a Section or bar, its only auto-layout child; code uses .wrap when the
   outer element has none),
   gap (a Section or bar looks through frames whose only child is an
   auto-layout frame), corner radius, and a fixed height.
   Per block, the values used anywhere inside it: text styles (size, line
   height, letter spacing, weight), text colours, shape colours (fills and
   strokes alike), spacing (paddings and fixed gaps) and corner radii. Each
   value carries where it came from (Figma layer, code element).

   A font size bound to a variable (on the text layer, on top of its text
   style, or in the style itself) is read from the variable in the breakpoint
   being compared (Desktop, Tablet, Mobile), and the line height and letter
   spacing follow it (both are a percentage of the size in the DC text styles).

   Text styles are compared where both sides have the element: a Figma style
   with no counterpart in code is a "missing element"; a code style with none
   in Figma is "not in Figma".

   Not compared: text content (Figma copy is partly placeholder), heights that
   follow the copy, a content box made only of layers that hug their text
   (a centred row of tag pills: its width follows the font), font family (Inter stands in for Matter; see CLAUDE.md),
   colours hidden under a photo or video, and image placeholders (.ph: no image
   supplied yet). */
import type { Alias, Node, Paint, TypeStyle } from "./figma-api";

/** value → where it was first seen */
export type ValueSet = Record<string, string>;
export type Measure = {
  /** Other blocks only (null for Sections and full-width bars) */
  x: number | null; width: number | null;
  /** Sections and full-width bars: union of what sits inside */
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
  /** Figma font sizes bound to a variable that the library table could not resolve */
  unresolvedSizes?: number;
  /** Code image placeholders (.ph) skipped */
  placeholders?: number;
};
export const SET_NAMES = ["text styles", "text colours", "shape colours", "spacing", "corner radii"] as const;
export type SetName = (typeof SET_NAMES)[number];
export type Row = { block: string; property: string; figma: string; code: string };
/** Library colour variables, by variable key and by id: hex per theme */
export type ColourTable = Record<string, { light?: string; dark?: string }>;
export const BREAKPOINTS = ["Desktop", "Tablet", "Mobile"] as const;
export type Breakpoint = (typeof BREAKPOINTS)[number];
/** Library number variables, by variable key and by id: value per breakpoint */
export type SizeTable = Record<string, Partial<Record<Breakpoint, number>>>;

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

/** Up to 3 distinct "where from" labels per value, joined with "; " */
export function addLabel(existing: string | undefined, from: string) {
  if (!existing) return from;
  const all = existing.split("; ");
  return all.includes(from) || all.length >= 3 ? existing : `${existing}; ${from}`;
}

/** "VariableID:<key>/<id>" (from a library) or "VariableID:<id>" (local) → table entry */
function lookup<T>(table: Record<string, T>, id: string): T | undefined {
  const body = id.replace(/^VariableID:/, "");
  const key = body.includes("/") ? body.split("/")[0] : null;
  return (key && table[key]) || table[id] || table[`VariableID:${body.split("/").pop()}`];
}

/** One alias for a text layer: a list (one per text run) counts only when every run uses the same variable */
function oneAlias(a: Alias | Alias[] | undefined): Alias | undefined {
  if (!Array.isArray(a)) return a;
  return a.length && a.every(x => x.id === a[0].id) ? a[0] : undefined;
}

const SHAPES = ["VECTOR", "ELLIPSE", "LINE", "BOOLEAN_OPERATION", "STAR", "POLYGON", "REGULAR_POLYGON"];
const hasImage = (n: Node) => (n.fills ?? []).some(p => (p.type === "IMAGE" || p.type === "VIDEO") && p.visible !== false);
/** The visible children that auto layout places (not absolutely positioned ones) */
const inFlow = (n: Node) => (n.children ?? []).filter(c => c.visible !== false && c.layoutPositioning !== "ABSOLUTE");
const covers = (a: Node["absoluteBoundingBox"], b: Node["absoluteBoundingBox"]) =>
  !!a && !!b && a.x <= b.x + 1 && a.y <= b.y + 1 && a.x + a.width >= b.x + b.width - 1 && a.y + a.height >= b.y + b.height - 1;

/** The first nested frame named "Section" that has padding: where Figma puts a block's rhythm */
function nestedSection(node: Node): Node | null {
  for (const c of node.children ?? []) {
    if (c.visible === false || c.type === "SLOT") continue;
    if (/^section$/i.test(c.name.trim()) && ((c.paddingTop ?? 0) > 0 || (c.paddingBottom ?? 0) > 0)) return c;
    const deeper = c.type === "INSTANCE" ? null : nestedSection(c);
    if (deeper) return deeper;
  }
  return null;
}

export type FigmaOptions = {
  /** The page frame (for x); omitted for a component variant */
  origin?: Node;
  /** 640 / 320: a variant is drawn at any width on the Components canvas, so its
     width and height are compared only when fixed and within the screen's content width */
  maxWidth?: number;
  /** Sections and full-width bars: compare the content box, not the block box or side padding */
  sectionLike: boolean;
  /** The page's theme: bound colours are resolved in this mode */
  theme: string;
  colours: ColourTable;
  /** The breakpoint compared: bound font sizes are resolved in this mode */
  mode?: Breakpoint;
  sizes?: SizeTable;
};

/* Figma side. */
export function measureFigma(node: Node, o: FigmaOptions): Measure {
  const box = node.absoluteBoundingBox!;
  const sets: Record<SetName, ValueSet> = Object.fromEntries(SET_NAMES.map(n => [n, {}])) as never;
  const add = (set: SetName, value: string, from: string) => { sets[set][value] = addLabel(sets[set][value], from); };
  const families = new Set<string>();
  let unresolved = 0, unresolvedSizes = 0;
  /* A text style with its bound font size read in this breakpoint. The size
     Figma reports is the one drawn on its canvas, which may be another mode. */
  const sized = (s: TypeStyle, alias: Alias | undefined): TypeStyle => {
    if (!alias || !o.mode || !o.sizes) return s;
    const size = lookup(o.sizes, alias.id)?.[o.mode];
    if (size === undefined) { unresolvedSizes++; return s; }
    if (!s.fontSize || size === s.fontSize) return { ...s, fontSize: size };
    /* REST reports letter spacing in px only; every DC text style sets it as a
       percentage of the size (-2% or -4%), so it scales with the size */
    const k = size / s.fontSize;
    const lineHeightPx = s.lineHeightUnit === "PIXELS" ? s.lineHeightPx
      : s.lineHeightPercentFontSize !== undefined ? size * s.lineHeightPercentFontSize / 100
      : s.lineHeightPx !== undefined ? s.lineHeightPx * k : undefined;
    return { ...s, fontSize: size, lineHeightPx, letterSpacing: s.letterSpacing !== undefined ? s.letterSpacing * k : undefined };
  };
  const colour = (p: Paint): string | null => {
    if (p.type !== "SOLID" || p.visible === false || !p.color || p.opacity === 0) return null;
    const bound = p.boundVariables?.color?.id;
    if (bound) {
      const value = lookup(o.colours, bound)?.[o.theme as "light" | "dark"];
      if (value) return p.opacity !== undefined && p.opacity < 1 ? value.slice(0, 7) + Math.round(p.opacity * 255).toString(16).padStart(2, "0").toUpperCase() : value;
      unresolved++;
    }
    return hex(p.color, p.opacity ?? 1);
  };
  const colours = (paints?: Paint[]) => (paints ?? []).map(colour).filter((c): c is string => !!c);
  const overlaps = (a: Node["absoluteBoundingBox"], b: Node["absoluteBoundingBox"]) =>
    !a || !b || (a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height);

  const walk = (n: Node, parent: Node | null, clip: Node["absoluteBoundingBox"] | null, inLogo = false) => {
    if (n.visible === false || n.opacity === 0) return;
    // Logo artwork: code shows logos as images or its own SVG, so vector colours inside a "logo" layer aren't compared
    const logo = inLogo || /logo/i.test(n.name);
    if (n.type === "COMPONENT_SET") return; // variants that aren't in use
    const b = n.absoluteBoundingBox;
    if (b && (b.width <= 0 || b.height <= 0) && n.type !== "LINE") return;
    if (clip && b && !overlaps(b, clip)) return; // entirely outside a clipping parent
    const from = parent ? `${parent.name} › ${n.name}` : n.name;
    if (n.type === "TEXT" && n.style) {
      // Bound on the layer (on top of the text style) wins over the style's own binding
      const alias = oneAlias(n.boundVariables?.fontSize) ?? oneAlias(n.style.boundVariables?.fontSize);
      add("text styles", styleKey(sized(n.style, alias)), from);
      if (n.style.fontFamily) families.add(n.style.fontFamily);
      colours(n.fills).forEach(c => add("text colours", c, from));
      for (const ov of Object.values(n.styleOverrideTable ?? {})) {
        // A run with its own size keeps it unless it binds its own variable
        const own = oneAlias(ov.boundVariables?.fontSize) ?? (ov.fontSize === undefined ? alias : undefined);
        add("text styles", styleKey(sized({ ...n.style, ...ov }, own)), from);
        colours(ov.fills).forEach(c => add("text colours", c, from));
      }
    } else if (["FRAME", "INSTANCE", "COMPONENT", "RECTANGLE", ...SHAPES].includes(n.type) && b) {
      // A colour under a photo (an image fill on the layer or on a child covering it) isn't seen
      const underImage = hasImage(n) || (n.children ?? []).some(c => c.visible !== false && hasImage(c) && covers(c.absoluteBoundingBox, b));
      const artwork = logo && SHAPES.includes(n.type);
      if (!underImage && !artwork) colours(n.fills).forEach(c => add("shape colours", c, from));
      if ((n.strokeWeight ?? 0) > 0 && !artwork) colours(n.strokes).forEach(c => add("shape colours", c, from));
      if (!SHAPES.includes(n.type)) {
        (n.rectangleCornerRadii ?? [n.cornerRadius ?? 0]).forEach(v => v > 0 && add("corner radii", radiusKey(v, b.width, b.height), from));
      }
      if (n.layoutMode && n.layoutMode !== "NONE") {
        /* A gap only spaces something between two or more children (Footer › Logo
           has one). A single text child still counts: the copy decides how many
           paragraphs there are, and copy isn't compared. */
        const kids = inFlow(n);
        const spaced = kids.length > 1 || kids[0]?.type === "TEXT";
        const gaps = [
          n.primaryAxisAlignItems === "SPACE_BETWEEN" || !spaced ? 0 : n.itemSpacing, // auto gap: not a value
          spaced && n.layoutWrap === "WRAP" && n.counterAxisAlignContent !== "SPACE_BETWEEN" ? n.counterAxisSpacing : 0,
          // Grid auto layout keeps its gaps in their own fields
          ...(spaced && n.layoutMode === "GRID" ? [n.gridRowGap, n.gridColumnGap] : []),
        ];
        [n.paddingTop, n.paddingBottom, n.paddingLeft, n.paddingRight, ...gaps]
          .forEach(v => v && v > 0 && add("spacing", `${r(v)}px`, from));
      }
    }
    const nextClip = n.clipsContent && b ? b : clip;
    // Slot contents (Grid columns) are blocks of their own, measured separately
    n.children?.filter(c => c.type !== "SLOT").forEach(c => walk(c, n, nextClip, logo));
  };
  walk(node, null, null);

  const fixedSize = o.maxWidth === undefined || (node.layoutSizingHorizontal === "FIXED" && box.width <= o.maxWidth);
  const ox = o.origin?.absoluteBoundingBox!.x;
  // Rhythm: the block's own padding, or its nested Section's when it has none
  const own = (node.paddingTop ?? 0) > 0 || (node.paddingBottom ?? 0) > 0;
  /* A full-width bar or Section with no padding of its own, whose only child
     that auto layout places is an auto-layout frame (Nav: an absolute "Fill"
     background plus a "Max-width" row), is a wrapper: its own gap has nothing
     to space, so padding and gap are read from that child. Code does the same
     (padding from .wrap when the outer element has none). */
  const wrapped = (n: Node) => {
    const only = n.layoutMode && n.layoutMode !== "NONE" && inFlow(n).length === 1 ? inFlow(n)[0] : null;
    // Rows and columns only: a grid frame's gaps are in other fields (Image Grid › Grid)
    return only && only.type === "FRAME" && (only.layoutMode === "HORIZONTAL" || only.layoutMode === "VERTICAL") ? only : null;
  };
  const rhythm = own ? node : nestedSection(node) ?? (o.sectionLike ? wrapped(node) : null) ?? node;
  /* Gap: a Section or bar whose rhythm is its own padding but which holds a
     single auto-layout frame (Footer › Stroke › Max-width + content) spaces
     nothing itself; the gap is read from the first frame down that isn't such
     a wrapper, where code's .wrap gap sits. */
  let spacer = rhythm;
  if (o.sectionLike && rhythm === node) for (let next = wrapped(spacer); next; next = wrapped(spacer)) spacer = next;
  const auto = spacer.layoutMode && spacer.layoutMode !== "NONE";
  // Content box: the union of the visible content, going through plain wrapper frames
  const plain = (c: Node) => ["FRAME", "GROUP"].includes(c.type) && (c.children ?? []).some(k => k.visible !== false)
    && !colours(c.fills).length && !(c.fills ?? []).some(p => p.type !== "SOLID" && p.visible !== false) && !((c.strokeWeight ?? 0) > 0 && colours(c.strokes).length);
  /* A background layer (a childless layer positioned absolutely and covering
     the block, like the Nav's "Fill" at inset -10px) isn't content: code draws
     it as the element's own background, which the code side doesn't count either. */
  const background = (c: Node, parent: Node) => parent === node && !c.children?.length && !hasImage(c)
    && c.layoutPositioning === "ABSOLUTE" && covers(c.absoluteBoundingBox, parent.absoluteBoundingBox);
  const leafNodes = (n: Node): Node[] => (n.children ?? [])
    .filter(c => c.visible !== false && c.absoluteBoundingBox && c.absoluteBoundingBox.width > 0 && !background(c, n))
    .flatMap(c => (plain(c) ? leafNodes(c) : [c]));
  const leafs = leafNodes(node);
  const kids = leafs.map(c => c.absoluteBoundingBox!);
  /* Content that only hugs its text (Filter: a centred, wrapping row of tag
     pills) is as wide as the copy set in the font, and Inter stands in for
     Matter, so its x and width follow the font like a copy-driven height: not compared. */
  const hugs = leafs.length > 0 && leafs.every(c => c.layoutSizingHorizontal === "HUG");
  const left = kids.length ? Math.min(...kids.map(k => k.x)) : box.x;
  const right = kids.length ? Math.max(...kids.map(k => k.x + k.width)) : box.x + box.width;
  return {
    x: !o.sectionLike && ox !== undefined ? r(box.x - ox) : null,
    width: !o.sectionLike && fixedSize ? r(box.width) : null,
    contentX: o.sectionLike && ox !== undefined && !hugs ? r(left - ox) : null,
    contentWidth: o.sectionLike && fixedSize && !hugs ? r(right - left) : null,
    height: fixedSize && node.layoutSizingVertical === "FIXED" ? r(box.height) : null,
    paddingTop: rhythm.paddingTop ?? 0, paddingBottom: rhythm.paddingBottom ?? 0,
    paddingLeft: o.sectionLike ? null : node.paddingLeft ?? 0,
    paddingRight: o.sectionLike ? null : node.paddingRight ?? 0,
    gap: auto && spacer.primaryAxisAlignItems !== "SPACE_BETWEEN" ? spacer.itemSpacing ?? 0 : null,
    axis: spacer.layoutMode === "HORIZONTAL" ? "row" : "column",
    radius: radiusKey(node.cornerRadius ?? 0, box.width, box.height),
    sets, families: [...families], unresolved, unresolvedSizes,
  };
}

/* Code side. Runs in the browser (page.evaluate), so it must be self-contained.
   A Section or a full-width bar (Nav, Footer: .page > .wrap) is compared by its
   content: the union of what sits inside .section__content or .wrap. */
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
    // The body of a closed <details> isn't drawn (Figma: a hidden "Expanded Content")
    const closed = e.closest("details:not([open])");
    if (closed && e !== closed && !e.closest("summary")) return false;
    return e.getClientRects().length > 0;
  };
  const label = (e: Element) => e.tagName.toLowerCase() + (e.classList[0] ? `.${e.classList[0]}` : "");
  /* The line height the browser draws: a hidden one-line probe styled like the
     element, so "normal" becomes the real number rather than a guess. */
  const lineHeight = (s: CSSStyleDeclaration) => {
    if (s.lineHeight !== "normal") return px(s.lineHeight);
    const probe = document.createElement("span");
    probe.textContent = "Hg";
    probe.style.cssText = "position:absolute;visibility:hidden;display:block;white-space:nowrap;padding:0;border:0;margin:0;line-height:normal";
    Object.assign(probe.style, { fontFamily: s.fontFamily, fontSize: s.fontSize, fontWeight: s.fontWeight, fontStyle: s.fontStyle });
    document.body.appendChild(probe);
    const h = probe.getBoundingClientRect().height;
    probe.remove();
    return h;
  };
  const textKey = (s: CSSStyleDeclaration) => {
    const ls = s.letterSpacing === "normal" ? 0 : px(s.letterSpacing);
    return `${r(px(s.fontSize))}px / ${r(lineHeight(s))}px / ${r(ls)}px / ${s.fontWeight}`;
  };
  /* A colour under a photo or video isn't seen: skip the background of an img
     or video itself, or of an element a photo or video fully covers (a logo
     image doesn't count: its tile is part of the logo, as in Figma). */
  const media = (e: Element) => {
    if (/^(IMG|VIDEO)$/.test(e.tagName)) return true;
    const b = e.getBoundingClientRect();
    // A logo image over its tile isn't a photo: the tile is the logo's own colour (Figma "Logo Container")
    return [...e.querySelectorAll("img, video")].filter(m => !m.closest('[class*="logo" i]')).some(m => {
      const c = m.getBoundingClientRect();
      return c.left <= b.left + 1 && c.top <= b.top + 1 && c.right >= b.right - 1 && c.bottom >= b.bottom - 1;
    });
  };
  const sets: Record<string, Record<string, string>> = { "text styles": {}, "text colours": {}, "shape colours": {}, spacing: {}, "corner radii": {} };
  const add = (set: string, value: string, from: string) => {
    const existing = sets[set][value];
    if (!existing) { sets[set][value] = from; return; }
    const all = existing.split("; ");
    if (!all.includes(from) && all.length < 3) sets[set][value] = `${existing}; ${from}`;
  };
  const families = new Set<string>();
  let placeholders = 0;
  const SVG_SHAPES = /^(path|circle|rect|ellipse|line|polygon|polyline)$/i;
  const visit = (e: Element) => {
    if (e !== el && e.hasAttribute("data-figma")) return; // a block of its own
    if (!shown(e)) return;
    if (e.classList.contains("ph")) { placeholders++; return; } // image not supplied yet
    const s = getComputedStyle(e);
    const from = label(e);
    const b = e.getBoundingClientRect();
    if (e instanceof SVGElement) {
      // Logo artwork isn't compared (see Figma side); an open line has no visible fill
      if (SVG_SHAPES.test(e.tagName) && !e.closest('[class*="logo" i], [aria-label*="logo" i]')) {
        const bb = (e as SVGGraphicsElement).getBBox();
        const fill = bb.width > 0 && bb.height > 0 ? toHex(s.fill) : null;
        if (fill) add("shape colours", fill, from);
        const stroke = px(s.strokeWidth) > 0 ? toHex(s.stroke) : null;
        if (stroke) add("shape colours", stroke, from);
      }
      [...e.children].forEach(visit);
      return;
    }
    const hasText = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim());
    if (hasText) {
      add("text styles", textKey(s), from);
      const c = toHex(s.color); if (c) add("text colours", c, from);
      families.add(s.fontFamily.split(",")[0].replace(/["']/g, "").trim());
    }
    /* Input placeholders are the text Figma draws in an empty field. Chrome
       forces line-height: normal on ::placeholder (a browser !important rule
       no page style can change), but the text sits in the field's own line
       box, so the field's line height is the one drawn. */
    if ((e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement) && e.placeholder) {
      const p = getComputedStyle(e, "::placeholder");
      const key = textKey(p).split(" / ");
      key[1] = `${r(lineHeight(s))}px`;
      add("text styles", key.join(" / "), `${from}::placeholder`);
      const c = toHex(p.color); if (c) add("text colours", c, `${from}::placeholder`);
    }
    /* Logo artwork drawn with a CSS mask (the Kia mark: one colour through the
       logo's shape) is artwork, like a vector inside a Figma "logo" layer. */
    const mask = s.getPropertyValue("mask-image") || s.getPropertyValue("-webkit-mask-image");
    const artwork = !!mask && mask !== "none" && !!e.closest('[class*="logo" i]');
    const bg = toHex(s.backgroundColor); if (bg && !media(e) && !artwork) add("shape colours", bg, from);
    for (const side of ["top", "right", "bottom", "left"]) {
      if (px(s.getPropertyValue(`border-${side}-width`)) > 0) {
        const c = toHex(s.getPropertyValue(`border-${side}-color`)); if (c) add("shape colours", c, from);
      }
    }
    // The root's side padding is the screen margin, outside the Figma block
    const sides = e === el ? [] : [s.paddingLeft, s.paddingRight];
    /* A gap only spaces something between two or more children, counted as
       Figma does (elements and bare text). A single text child still counts,
       as on the Figma side: the copy decides how many paragraphs there are. */
    const items = [...e.childNodes].filter(c => c.nodeType === 3 ? !!c.textContent!.trim() : c instanceof Element && shown(c));
    const textLeaf = (c: ChildNode) => c.nodeType === 3 || (!(c as Element).children.length && !!c.textContent!.trim());
    const spaced = items.length > 1 || (items.length === 1 && textLeaf(items[0]));
    const gaps = s.justifyContent.includes("space-") || !spaced ? [] : [s.rowGap, s.columnGap];
    // Vertical margins space things too (horizontal ones are often auto, for centring)
    const margins = e === el ? [] : [s.marginTop, s.marginBottom];
    for (const v of [s.paddingTop, s.paddingBottom, ...sides, ...gaps, ...margins]) {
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
  const box = inner ?? el;
  const bs = getComputedStyle(box), br = box.getBoundingClientRect();
  /* Padding: the outer element's, or the inner .wrap's when the outer has none
     (Nav keeps its padding on .nav__inner). Mirrors the Figma side's wrapper rule. */
  const padded = (s: CSSStyleDeclaration) => px(s.paddingTop) > 0 || px(s.paddingBottom) > 0;
  const pad = inner && !padded(outer) ? bs : outer;
  // Content: the union of what is shown inside the content box, going through plain wrappers
  const plain = (k: Element) => {
    if (k instanceof SVGElement || /^(IMG|VIDEO|INPUT|TEXTAREA|BUTTON|SELECT)$/.test(k.tagName) || !k.children.length) return false;
    const ks = getComputedStyle(k);
    const hasText = [...k.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim());
    const border = ["top", "right", "bottom", "left"].some(side => px(ks.getPropertyValue(`border-${side}-width`)) > 0);
    return !hasText && !toHex(ks.backgroundColor) && !border;
  };
  const leaves = (n: Element): DOMRect[] => [...n.children].filter(shown)
    .flatMap(k => (plain(k) ? leaves(k) : [k.getBoundingClientRect()])).filter(k => k.width > 0);
  const kids = leaves(box);
  /* The visible gap: the space between the first two children next to each
     other along each axis, whether made with gap, margins or padding. */
  const direct = [...box.children].filter(shown).map(k => k.getBoundingClientRect()).filter(k => k.width > 0 && k.height > 0);
  const visible = (axis: "row" | "column") => {
    const sorted = [...direct].sort((a, b) => (axis === "column" ? a.top - b.top : a.left - b.left));
    for (let i = 1; i < sorted.length; i++) {
      const d = axis === "column" ? sorted[i].top - sorted[i - 1].bottom : sorted[i].left - sorted[i - 1].right;
      if (d >= -0.5) return r(Math.max(0, d));
    }
    return null;
  };
  const cl = kids.length ? Math.min(...kids.map(k => k.left)) : br.left;
  const cr = kids.length ? Math.max(...kids.map(k => k.right)) : br.right;
  return {
    x: sectionLike ? null : r(rect.left + window.scrollX),
    width: sectionLike ? null : r(rect.width),
    contentX: sectionLike ? r(cl + window.scrollX) : null,
    contentWidth: sectionLike ? r(cr - cl) : null,
    height: r(rect.height),
    paddingTop: px(pad.paddingTop), paddingBottom: px(pad.paddingBottom),
    paddingLeft: sectionLike ? null : px(outer.paddingLeft), paddingRight: sectionLike ? null : px(outer.paddingRight),
    gap: null, rowGap: visible("column") ?? px(bs.rowGap), columnGap: visible("row") ?? px(bs.columnGap),
    radius: radiusKey(px(bs.borderTopLeftRadius), br.width, br.height),
    sets: sets as Record<SetName, Record<string, string>>,
    families: [...families], placeholders,
  };
}

/** Is the code block a Section or a full-width bar? (Decides how Figma is measured.) */
export function isSectionLike(selectorIndex: number) {
  const el = document.querySelectorAll("[data-figma]")[selectorIndex];
  return !!el.querySelector(":scope > .section__content, :scope > .wrap");
}

/* "16px / 19px / -0.5px / 500" → numbers */
const parseStyle = (k: string) => { const [size, , , weight] = k.split(" / ").map(v => parseFloat(v)); return { size, weight }; };

/* Text styles where both sides have the element: pair each Figma-only style
   with the closest code-only one (font size within 30%, then weight). */
function pairTextStyles(block: string, f: ValueSet, c: ValueSet): Row[] {
  const onlyF = Object.keys(f).filter(v => !(v in c)).sort(), onlyC = Object.keys(c).filter(v => !(v in f)).sort();
  const free = new Set(onlyC);
  const rows: Row[] = [];
  const missing: string[] = [];
  const word = (label: string) => label.split(" › ").pop()!.toLowerCase().replace(/[^a-z]/g, "");
  for (const fv of onlyF) {
    // 1. By role: a Figma "Title" layer pairs with a code element whose class says "title"
    const names = f[fv].split("; ").map(word).filter(w => w.length >= 3);
    const named = Object.keys(c).find(cv => names.some(w => c[cv].toLowerCase().split("; ").some(l => l.replace(/^[a-z0-9]+/, "").includes(w))));
    if (named) {
      free.delete(named);
      rows.push({ block, property: "text styles", figma: `${fv} (${f[fv]})`, code: `${named} (${c[named]})` });
      continue;
    }
    // 2. By size
    const a = parseStyle(fv);
    let best: string | null = null, bestScore = Infinity;
    for (const cv of free) {
      const b = parseStyle(cv);
      if (Math.abs(a.size - b.size) > 0.3 * Math.max(a.size, b.size)) continue;
      const score = Math.abs(a.size - b.size) * 1000 + Math.abs(a.weight - b.weight);
      if (score < bestScore) { best = cv; bestScore = score; }
    }
    if (best) {
      free.delete(best);
      rows.push({ block, property: "text styles", figma: `${fv} (${f[fv]})`, code: `${best} (${c[best]})` });
    } else missing.push(`${f[fv]}: ${fv}`);
  }
  if (missing.length) rows.push({ block, property: "missing element", figma: missing.join("; "), code: "—" });
  if (free.size) rows.push({ block, property: "not in Figma", figma: "—", code: [...free].map(v => `${c[v]}: ${v}`).join("; ") });
  return rows;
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
    if (name === "text styles") { rows.push(...pairTextStyles(block, f, c)); continue; }
    const onlyF = Object.keys(f).filter(v => !(v in c)).sort(), onlyC = Object.keys(c).filter(v => !(v in f)).sort();
    const show = (vs: string[], src: Record<string, string>) => vs.map(v => `${v} (${src[v]})`).join(", ") || "—";
    if (onlyF.length || onlyC.length) rows.push({ block, property: name, figma: show(onlyF, f), code: show(onlyC, c) });
  }
  return rows;
}

/* The blocks of a page frame, in order: its visible instances, going into
   plain frames (such as Services "Content Carousels") and into slots of an
   instance (such as Grid 1x2 columns). Hidden layers (.Mobile Menu) and hidden
   slots (a Grid 1x2 with "Show Column 1" off, as on Govt.nz app and Tencent)
   are skipped, as the content pull skips them (scripts/pull-case-studies.mjs). */
export function figmaBlocks(frame: Node): Node[] {
  const out: Node[] = [];
  const walk = (n: Node) => {
    for (const c of n.children ?? []) {
      if (c.visible === false) continue;
      if (c.type === "INSTANCE") {
        out.push(c);
        (c.children ?? []).filter(s => s.type === "SLOT" && s.visible !== false).forEach(walk);
      } else if (["FRAME", "GROUP", "SECTION", "SLOT"].includes(c.type)) walk(c);
    }
  };
  walk(frame);
  return out;
}

/* A variant as the page instance shows it: layers the instance hides with a
   boolean component property (Image Grid's Title is off on the Work page)
   follow the instance, so a variant isn't compared with layers the page
   doesn't draw. The same goes one level down: the cards inside a block (Staff
   Grid's cards have Location, Tags and Email off on the About page) take the
   settings of the page's matching card, found by layer path, else by position
   among the cards with the same properties.

   Text colours the page instance overrides follow it too, as Figma keeps them
   when you swap an instance's variant (Breakpoint=Desktop to Mobile): a text
   layer whose colours on the page differ from its own main component (`main`,
   the variant the page uses) takes the page's colours in the variant's text
   layer at the same layer path (same names, as Figma matches them). Home's
   Facts sets all its text to primary where the component draws the body in
   secondary. Only colours move (the base fill and the fills in the text's
   override table); sizes and line heights stay the variant's. An override
   with no text layer at that path in the variant is reported in `notes`. */
export function withInstanceProps(variant: Node, instance: Node, main?: Node, notes?: string[]): Node {
  type Props = NonNullable<Node["componentProperties"]>;
  const signature = (n: Node) => Object.keys(n.componentProperties ?? {}).sort().join("|");
  const byPath = new Map<string, Node>();
  const bySignature = new Map<string, Node[]>();
  /** Layer path keys, numbered when two siblings share a path */
  const keyer = () => { const used = new Map<string, number>(); return (path: string) => { const i = (used.get(path) ?? 0) + 1; used.set(path, i); return i > 1 ? `${path}#${i}` : path; }; };
  /** Every text layer under a node, with its path key, in layer order */
  const texts = (root: Node) => {
    const out: { key: string; node: Node }[] = [];
    const k = keyer();
    const walk = (n: Node, path: string) => n.children?.forEach(c => {
      const key = k(`${path}/${c.name}`);
      if (c.type === "TEXT") out.push({ key, node: c });
      walk(c, key);
    });
    walk(root, "");
    return out;
  };
  const pageKey = keyer();
  const collect = (n: Node, path: string) => {
    for (const c of n.children ?? []) {
      const key = pageKey(`${path}/${c.name}`);
      if (c.type === "INSTANCE") {
        byPath.set(key, c);
        bySignature.set(signature(c), [...(bySignature.get(signature(c)) ?? []), c]);
      }
      collect(c, key);
    }
  };
  collect(instance, "");

  /* The page's text colour overrides, keyed by the variant text layer they land on */
  const recolour = new Map<string, Node>();
  if (main) {
    const own = new Map(texts(main).map(t => [t.key, t.node]));
    const target = new Set(texts(variant).map(t => t.key));
    for (const t of texts(instance)) {
      const was = own.get(t.key);
      if (!was || textColours(t.node) === textColours(was)) continue;
      if (target.has(t.key)) recolour.set(t.key, t.node);
      else notes?.push(`${variant.name}: no text layer at "${t.key}" for the page's text colour override.`);
    }
  }

  const variantKey = keyer();
  const taken = new Map<string, number>();
  const apply = (n: Node, props: Props, path: string): Node => {
    const ref = n.componentPropertyReferences?.visible;
    const p = ref ? props[ref] : undefined;
    const visible = p?.type === "BOOLEAN" && p.value === false ? false : n.visible;
    const children = n.children?.map(c => {
      const key = variantKey(`${path}/${c.name}`);
      let scope = props;
      if (c.type === "INSTANCE") {
        const sig = signature(c);
        const i = taken.get(sig) ?? 0;
        taken.set(sig, i + 1);
        const match = byPath.get(key) ?? bySignature.get(sig)?.[i];
        if (match?.componentProperties) scope = { ...props, ...match.componentProperties };
      }
      const out = apply(c, scope, key);
      const page = c.type === "TEXT" ? recolour.get(key) : undefined;
      if (!page) return out;
      const table: NonNullable<Node["styleOverrideTable"]> = {};
      for (const [k, ov] of Object.entries(c.styleOverrideTable ?? {})) { const { fills: _drop, ...rest } = ov; table[k] = rest; }
      for (const [k, ov] of Object.entries(page.styleOverrideTable ?? {})) if (ov.fills) table[`page:${k}`] = { fills: ov.fills };
      return { ...out, fills: page.fills, styleOverrideTable: table };
    });
    return { ...n, visible, children };
  };
  return apply(variant, instance.componentProperties ?? {}, "");
}

/** A text layer's colours (its fill and the fills in its override table), as a sorted list, for comparing two layers */
function textColours(n: Node): string {
  const key = (p: Paint) => JSON.stringify([p.type, p.visible ?? true, p.opacity ?? 1, p.color ?? null, p.boundVariables?.color?.id ?? null]);
  const paints = [...(n.fills ?? []), ...Object.values(n.styleOverrideTable ?? {}).flatMap(ov => ov.fills ?? [])];
  return JSON.stringify([...new Set(paints.map(key))].sort());
}

/** "Breakpoint=Desktop, Service=Design" → { Breakpoint: "Desktop", Service: "Design" } */
export function variantProps(name: string): Record<string, string> {
  return Object.fromEntries(name.split(",").map(p => p.split("=").map(s => s.trim())).filter(p => p.length === 2));
}
export const BREAKPOINT_PROPS = ["Breakpoint", "Responsive"];
