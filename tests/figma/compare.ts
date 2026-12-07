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
   in Figma is "not in Figma". A difference is paired by role: the Figma text
   style's name (H1, Body…) with the code element's .t-* class, then by size.
   Text is labelled by its text style and position in the block, never its
   layer name (layer names are often copy, like the Services Header's).

   Not compared: text content (Figma copy is partly placeholder), heights that
   follow the copy, a content box made only of layers that hug their text
   (a centred row of tag pills: its width follows the font), font family (Matter, or "Matter Fallback" while its files are missing; see CLAUDE.md),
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
  /** Figma: fixed itemSpacing (null for auto / space-between / spacing nothing) and its axis. Code: row and column gaps (null: fewer than two children). */
  gap: number | null; axis?: "row" | "column"; rowGap?: number | null; columnGap?: number | null;
  /** Figma: the block's gap spaces nothing (fewer than two children in flow) */
  gapSpacesNothing?: boolean;
  /** Text (by .t-* role) and media, in order */
  leaves: string[];
  /** Spacing per frame (Figma) or element (code); see SpacingRecord */
  records: SpacingRecord[];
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

/* Spacing is compared like with like: each value has a kind, and a value
   only meets values of the same kind.
   - padding top / right / bottom / left
   - vertical gap: between items on different lines (Figma: a vertical stack's
     gap, a wrapping row's row gap, a grid's row gap; code: a flex column's
     gap, a wrapping flex row's row gap, a grid's row gap)
   - horizontal gap: between items on the same line (a horizontal stack's gap,
     a grid's column gap; code: a flex row's gap, a grid's column gap)
   - wrap gap: a wrapping row's gap between its lines. Whether a row wraps
     follows its copy and font (not compared), so two paired wrapping rows
     compare it whether or not they wrap; otherwise it counts, as a vertical
     gap, only where the row has wrapped (wrapped: true)
   - columns: a grid's column count, where it holds two or more items
     (compared only between paired grids: one column in Figma against two in code
     is a difference even where both draw the same row gap)
   A gap counts only where it spaces something, read from where the items are
   drawn on both sides: a vertical gap needs two items on different lines, a
   horizontal one two items on the same line (a wrapping row of two that has
   wrapped spaces nothing sideways). A single Figma text with several
   paragraphs counts as items on different lines: code draws them as elements. */
export const SPACING_KINDS = ["padding top", "padding right", "padding bottom", "padding left", "vertical gap", "horizontal gap", "wrap gap", "columns"] as const;
export type SpacingKind = (typeof SPACING_KINDS)[number];
/** One auto-layout frame (Figma) or element (code): its spacing, the leaves
    (text, media) it holds, and the leaves of each child in flow */
export type SpacingRecord = { from: string; leaves: number[]; vals: Partial<Record<SpacingKind, number>>; kids: number[][]; wrapped?: boolean };

/** Does this auto-layout frame's gap space anything? */
const spaces = (n: Node) => { const k = inFlow(n); return k.length > 1 || k[0]?.type === "TEXT"; };
type Box = { x: number; y: number; width: number; height: number };
/** Of boxes in flow order: do two share a line, are two on different lines? */
export function lines(boxes: Box[]) {
  let same = false, apart = false;
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5) same = true; else apart = true;
  }
  return { same, apart };
}

/** A Figma auto-layout frame's spacing, by kind (zero and "spaces nothing" left out) */
export function figmaSpacing(n: Node): Partial<Record<SpacingKind, number>> {
  const v: Partial<Record<SpacingKind, number>> = {};
  const put = (k: SpacingKind, x: number | undefined) => { if (x && x > 0) v[k] = r(x); };
  put("padding top", n.paddingTop); put("padding right", n.paddingRight);
  put("padding bottom", n.paddingBottom); put("padding left", n.paddingLeft);
  /* A layer that draws nothing (opacity 0, no children: the Link's Underline
     at rest) isn't an item a gap spaces */
  const kids = inFlow(n).filter(k => !(k.opacity === 0 && !k.children?.length));
  const paragraphs = kids.length === 1 && kids[0].type === "TEXT" && /\n/.test(kids[0].characters ?? "");
  const { same, apart } = paragraphs ? { same: false, apart: true } : lines(kids.map(k => k.absoluteBoundingBox!).filter(Boolean));
  if (n.layoutMode === "GRID") {
    if (kids.length > 1) put("columns", n.gridColumnCount);
    if (apart) put("vertical gap", n.gridRowGap);
    if (same) put("horizontal gap", n.gridColumnGap);
    return v;
  }
  const gap = n.primaryAxisAlignItems === "SPACE_BETWEEN" ? undefined : n.itemSpacing; // auto gap: not a value
  const wrapGap = n.layoutWrap === "WRAP" && n.counterAxisAlignContent !== "SPACE_BETWEEN" ? n.counterAxisSpacing : undefined;
  if (n.layoutMode === "VERTICAL") { if (apart) put("vertical gap", gap); }
  else { if (same) put("horizontal gap", gap); if (kids.length > 1) put("wrap gap", wrapGap); }
  return v;
}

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
  /** The page at this breakpoint (for x): the page component or a preview instance */
  origin?: Node;
  /** A block measured on its own, not on a page (unit tests): its width and height
     are compared only when fixed and within this width */
  maxWidth?: number;
  /** Sections and full-width bars: compare the content box, not the block box or side padding */
  sectionLike: boolean;
  /** The page's theme: bound colours are resolved in this mode, except under a layer
     that sets its own (Node.theme, as the Nav does) */
  theme: string;
  colours: ColourTable;
  /** The breakpoint compared: bound font sizes are resolved in this mode */
  mode?: Breakpoint;
  sizes?: SizeTable;
  /** Text style id → name (H1, Body…), to label and pair text by role */
  textStyles?: Record<string, string>;
};

/** A DC text style's name → its code class: "Large Body Subheader" → "t-large-body-sub", "Small Body" → "t-small" */
export function textStyleClass(name: string) {
  const base = name.split("/").pop()!.trim().toLowerCase().replace(/\s+subheader$/, "-sub").replace(/^small body$/, "small").replace(/\s+/g, "-");
  return `t-${base}`;
}

/* Figma side. */
export function measureFigma(node: Node, o: FigmaOptions): Measure {
  const box = node.absoluteBoundingBox!;
  const sets: Record<SetName, ValueSet> = Object.fromEntries(SET_NAMES.map(n => [n, {}])) as never;
  const add = (set: SetName, value: string, from: string) => { sets[set][value] = addLabel(sets[set][value], from); };
  const families = new Set<string>();
  let unresolved = 0, unresolvedSizes = 0, textNo = 0;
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
      const value = lookup(o.colours, bound)?.[theme as "light" | "dark"];
      if (value) return p.opacity !== undefined && p.opacity < 1 ? value.slice(0, 7) + Math.round(p.opacity * 255).toString(16).padStart(2, "0").toUpperCase() : value;
      unresolved++;
    }
    return hex(p.color, p.opacity ?? 1);
  };
  const colours = (paints?: Paint[]) => (paints ?? []).map(colour).filter((c): c is string => !!c);
  const overlaps = (a: Node["absoluteBoundingBox"], b: Node["absoluteBoundingBox"]) =>
    !a || !b || (a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height);

  const leaves: string[] = [];
  const records: SpacingRecord[] = [];
  const recordOf = new Map<Node, SpacingRecord>();
  /* Returns the leaves (text by role, media) under n, in order. Each frame
     records its spacing by kind with the leaves it holds, so the comparison
     can pair it with the code element that holds the same leaves. */
  /* The Tokens mode in force: the page's, or the nearest layer's that sets its own */
  let theme = o.theme;
  const walk = (n: Node, parent: Node | null, clip: Node["absoluteBoundingBox"] | null, inLogo = false): number[] => {
    const outer = theme;
    if (n.theme) theme = n.theme;
    try { return walkIn(n, parent, clip, inLogo); } finally { theme = outer; }
  };
  const walkIn = (n: Node, parent: Node | null, clip: Node["absoluteBoundingBox"] | null, inLogo = false): number[] => {
    if (n.visible === false || n.opacity === 0) return [];
    // Logo artwork: code shows logos as images or its own SVG, so vector colours inside a "logo" layer aren't compared
    const logo = inLogo || /logo/i.test(n.name);
    if (n.type === "COMPONENT_SET") return []; // variants that aren't in use
    const b = n.absoluteBoundingBox;
    if (b && (b.width <= 0 || b.height <= 0) && n.type !== "LINE") return [];
    if (clip && b && !overlaps(b, clip)) return []; // entirely outside a clipping parent
    const from = parent ? `${parent.name} › ${n.name}` : n.name;
    const own: number[] = [];
    let rec: SpacingRecord | null = null;
    if (n.type === "TEXT" && n.style) {
      /* By role and position, never the layer name: "text 2 (H1)" */
      const styleName = n.styles?.text ? o.textStyles?.[n.styles.text] : undefined;
      const from = `text ${++textNo} (${styleName ?? "no text style"})`;
      own.push(leaves.push(styleName ? textStyleClass(styleName) : "text") - 1);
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
      if (hasImage(n) && !logo) own.push(leaves.push("media") - 1);
      if (!underImage && !artwork) colours(n.fills).forEach(c => add("shape colours", c, from));
      if ((n.strokeWeight ?? 0) > 0 && !artwork) colours(n.strokes).forEach(c => add("shape colours", c, from));
      if (!SHAPES.includes(n.type)) {
        (n.rectangleCornerRadii ?? [n.cornerRadius ?? 0]).forEach(v => v > 0 && add("corner radii", radiusKey(v, b.width, b.height), from));
      }
      if (n.layoutMode && n.layoutMode !== "NONE") {
        const vals = figmaSpacing(n);
        const k = inFlow(n).map(c => c.absoluteBoundingBox!).filter(Boolean);
        rec = { from, leaves: [], vals, kids: [], wrapped: n.layoutWrap === "WRAP" && lines(k).apart };
      }
    }
    const nextClip = n.clipsContent && b ? b : clip;
    // Slot contents (Grid columns) are blocks of their own, measured separately
    const flow = new Set(inFlow(n));
    const kids = (n.children ?? []).filter(c => c.type !== "SLOT").map(c => ({ c, l: walk(c, n, nextClip, logo) }));
    const all = [...own, ...kids.flatMap(k => k.l)];
    if (rec) {
      rec.leaves = all;
      rec.kids = kids.filter(k => flow.has(k.c)).map(k => k.l);
      records.push(rec);
      recordOf.set(n, rec);
    }
    return all;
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
  // The rhythm's top and bottom padding are compared on their own (padding top, padding bottom)
  const rr = recordOf.get(rhythm);
  if (rr) { delete rr.vals["padding top"]; delete rr.vals["padding bottom"]; }
  /* Gap: a Section or bar whose rhythm is its own padding but which holds a
     single auto-layout frame (Footer › Stroke › Max-width + content) spaces
     nothing itself; the gap is read from the first frame down that isn't such
     a wrapper, where code's .wrap gap sits. */
  /* A rhythm read from a nested Section (Contact on /contact/: the form's
     "Section" frame) is padding only: that frame holds one column, so the
     block's gap is still its own. */
  let spacer = rhythm === node || rhythm === wrapped(node) ? rhythm : node;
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
  const leafPairs = (n: Node): [Node, Node][] => (n.children ?? [])
    .filter(c => c.visible !== false && c.absoluteBoundingBox && c.absoluteBoundingBox.width > 0 && !background(c, n))
    .flatMap(c => (plain(c) ? leafPairs(c) : [[c, n] as [Node, Node]]));
  const pairs = leafPairs(node);
  const leafs = pairs.map(([c]) => c);
  const kids = leafs.map(c => c.absoluteBoundingBox!);
  /* Content that only hugs its text (Filter: a wrapping row of tag pills) is
     as wide as the copy set in the font, and the code font can differ from Figma's (the fallback while Matter is missing), so
     its width follows the font like a copy-driven height: not compared. Its x
     is compared only when its rows start at the left (Filter since 2 Dec);
     a centred or right-aligned row's x follows the font too. */
  const hugs = leafs.length > 0 && leafs.every(c => c.layoutSizingHorizontal === "HUG");
  const leftAligned = pairs.every(([, p]) => p.layoutMode !== "HORIZONTAL" || !p.primaryAxisAlignItems || p.primaryAxisAlignItems === "MIN");
  const left = kids.length ? Math.min(...kids.map(k => k.x)) : box.x;
  const right = kids.length ? Math.max(...kids.map(k => k.x + k.width)) : box.x + box.width;
  return {
    x: !o.sectionLike && ox !== undefined ? r(box.x - ox) : null,
    width: !o.sectionLike && fixedSize ? r(box.width) : null,
    contentX: o.sectionLike && ox !== undefined && (!hugs || leftAligned) ? r(left - ox) : null,
    contentWidth: o.sectionLike && fixedSize && !hugs ? r(right - left) : null,
    height: fixedSize && node.layoutSizingVertical === "FIXED" ? r(box.height) : null,
    paddingTop: rhythm.paddingTop ?? 0, paddingBottom: rhythm.paddingBottom ?? 0,
    paddingLeft: o.sectionLike ? null : node.paddingLeft ?? 0,
    paddingRight: o.sectionLike ? null : node.paddingRight ?? 0,
    /* A gap that spaces nothing (fewer than two children in flow) isn't a
       value: Image Grid on Mobile holds only its Grid (its Title is hidden) */
    gap: auto && spacer.primaryAxisAlignItems !== "SPACE_BETWEEN" && spaces(spacer) ? spacer.itemSpacing ?? 0 : null,
    gapSpacesNothing: auto && !spaces(spacer),
    axis: spacer.layoutMode === "HORIZONTAL" ? "row" : "column",
    radius: radiusKey(node.cornerRadius ?? 0, box.width, box.height),
    sets, families: [...families], unresolved, unresolvedSizes, leaves, records,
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
  /* The text style class in force on an element (its own or an ancestor's in
     the block): a from-640 class (.t-640-large-body) wins from 640 up */
  const wide = matchMedia("(min-width: 640px)").matches;
  const textClass = (e: Element): string | null => {
    for (let n: Element | null = e; n; n = n === el ? null : n.parentElement) {
      const cls = [...n.classList];
      const from640 = wide ? cls.find(c => c.startsWith("t-640-")) : undefined;
      if (from640) return `t-${from640.slice(6)}`;
      const own = cls.find(c => c.startsWith("t-") && !c.startsWith("t-640-"));
      if (own) return own;
    }
    return null;
  };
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
  const leaves: string[] = [];
  type Rec = { from: string; leaves: number[]; vals: Record<string, number>; kids: number[][]; wrapped?: boolean };
  const records: Rec[] = [];
  const recordOf = new Map<Element, Rec>();
  /* An element in flow: shown and not taken out of the layout (Figma: a layer
     positioned absolutely isn't placed by auto layout) */
  const flows = (c: Element) => shown(c) && !/^(absolute|fixed)$/.test(getComputedStyle(c).position);
  // Same as lines() above (this function runs in the browser, so it can't use module code)
  const lines = (q: { x: number; y: number; width: number; height: number }[]) => {
    let same = false, apart = false;
    for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) {
      const a = q[i], b = q[j];
      if (a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5) same = true; else apart = true;
    }
    return { same, apart };
  };
  /* Returns the leaves (text by role, media) under e, in order; mirrors the
     Figma side. Text inside a text leaf (a link in a paragraph) is part of it. */
  const visit = (e: Element, inText = false): number[] => {
    if (e !== el && e.hasAttribute("data-figma")) return []; // a block of its own
    if (!shown(e)) return [];
    if (e.classList.contains("ph")) { placeholders++; return [leaves.push("media") - 1]; } // image not supplied yet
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
      [...e.children].forEach(c => visit(c, inText));
      return [];
    }
    const own: number[] = [];
    if (/^(IMG|VIDEO)$/.test(e.tagName) && !e.closest('[class*="logo" i]')) own.push(leaves.push("media") - 1);
    const hasText = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim());
    if (hasText) {
      if (!inText) own.push(leaves.push(textClass(e) ?? "text") - 1);
      add("text styles", textKey(s), `${from} (${textClass(e) ?? "no .t-* class"})`);
      const c = toHex(s.color); if (c) add("text colours", c, from);
      families.add(s.fontFamily.split(",")[0].replace(/["']/g, "").trim());
    }
    /* Input placeholders are the text Figma draws in an empty field. Chrome
       forces line-height: normal on ::placeholder (a browser !important rule
       no page style can change), but the text sits in the field's own line
       box, so the field's line height is the one drawn. */
    if ((e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement) && e.placeholder) {
      own.push(leaves.push(textClass(e) ?? "text") - 1);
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
    /* An inset ring (box-shadow: inset 0 0 0 <w> <colour>) is a stroke drawn
       inside the box and left out of its layout: Figma's inside stroke on a
       frame that doesn't count strokes in layout (the .Tags pills) */
    for (const m of s.boxShadow.matchAll(/(rgba?\([^)]*\))\s+0px\s+0px\s+0px\s+([\d.]+)px\s+inset|inset\s+0px\s+0px\s+0px\s+([\d.]+)px\s+(rgba?\([^)]*\))/g)) {
      const c = toHex(m[1] ?? m[4]); if (c && px(m[2] ?? m[3]) > 0) add("shape colours", c, from);
    }
    /* Spacing by kind (see SPACING_KINDS). The root's side padding is the
       screen margin, outside the Figma block. A gap only spaces something
       between two or more children in flow, counted as Figma does (elements
       and bare text); a single text child still counts. */
    const vals: Record<string, number> = {};
    const put = (k: string, v: string | number) => { const n = typeof v === "number" ? v : v.endsWith("px") ? px(v) : 0; if (n > 0) vals[k] = r(n); };
    // The block's own side padding is the screen margin, and its top and bottom its rhythm (compared on their own)
    /* Padding that an equal negative margin takes back, on a box that draws
       nothing (no background, no border), moves nothing: the theme switch's
       tap target around its dots. */
    const draws = !!toHex(s.backgroundColor) || ["top", "right", "bottom", "left"].some(d => px(s.getPropertyValue(`border-${d}-width`)) > 0);
    const padSide = (d: "Top" | "Right" | "Bottom" | "Left") => {
      const v = px(s[`padding${d}`]);
      if (!draws && v > 0 && Math.abs(px(s[`margin${d}`]) + v) < 0.5) return;
      put(`padding ${d.toLowerCase()}`, v);
    };
    if (e !== el) (["Top", "Bottom", "Left", "Right"] as const).forEach(padSide);
    const boxes = [...e.children].filter(flows).map(c => { const q = c.getBoundingClientRect(); return { x: q.left, y: q.top, width: q.width, height: q.height }; }).filter(q => q.width > 0 || q.height > 0);
    const lined = lines(boxes);
    let { same, apart } = lined;
    /* Items the walk can't see as elements: bare text, and a ::before or ::after
       in flow (the location option's dot, Figma's Ellipse beside its Label).
       In a flex container they sit on the line its direction gives. */
    const drawn = (w: "::before" | "::after") => { const ps = getComputedStyle(e, w); return ps.content !== "none" && ps.content !== "normal" && ps.display !== "none" ? ps : null; };
    const extra = (["::before", "::after"] as const).filter(w => { const ps = drawn(w); return !!ps && !/^(absolute|fixed)$/.test(ps.position); }).length
      + [...e.childNodes].filter(c => c.nodeType === 3 && c.textContent!.trim()).length;
    if (/flex/.test(s.display) && extra && boxes.length + extra >= 2) {
      if (s.flexDirection.startsWith("row") && s.flexWrap === "nowrap") same = true;
      if (s.flexDirection.startsWith("column")) apart = true;
    }

    const spread = (v: string) => v.includes("space-");
    if (/grid/.test(s.display)) {
      if (boxes.length > 1) put("columns", s.gridTemplateColumns === "none" ? 1 : s.gridTemplateColumns.split(/\s+/).length);
      if (apart) put("vertical gap", s.rowGap);
      if (same) put("horizontal gap", s.columnGap);
    } else if (/flex/.test(s.display)) {
      const row = s.flexDirection.startsWith("row"), wraps = s.flexWrap !== "nowrap";
      const many = boxes.length + extra > 1;
      if (row) { if (same && !spread(s.justifyContent)) put("horizontal gap", s.columnGap); if (many && wraps && !spread(s.alignContent)) put("wrap gap", s.rowGap); }
      else { if (apart && !spread(s.justifyContent)) put("vertical gap", s.rowGap); if (many && wraps && !spread(s.alignContent)) put("horizontal gap", s.columnGap); }
    }
    /* Vertical margins space things too (horizontal ones are often auto, for
       centring): between siblings a margin is a stack gap, at the edge of its
       parent it is padding. */
    if (e !== el) {
      const sib = (dir: "previousElementSibling" | "nextElementSibling") => { let n = e[dir]; while (n && !flows(n)) n = n[dir]; return !!n; };
      if (px(s.marginTop) > 0) put(sib("previousElementSibling") ? "vertical gap" : "padding top", s.marginTop); // negative margins only take space back
      if (px(s.marginBottom) > 0) put(sib("nextElementSibling") ? "vertical gap" : "padding bottom", s.marginBottom);
    }
    for (const v of [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius]) {
      if (v.endsWith("px") && px(v) > 0) add("corner radii", radiusKey(px(v), b.width, b.height), from);
    }
    const inner = inText || hasText;
    const kids = [...e.children].map(c => ({ c, l: visit(c, inner) }));
    const all = [...own, ...kids.flatMap(k => k.l)];
    if (Object.keys(vals).length) { const rec = { from, leaves: all, vals, kids: kids.filter(k => flows(k.c)).map(k => k.l), wrapped: /flex/.test(s.display) && s.flexDirection.startsWith("row") && lined.apart }; records.push(rec); recordOf.set(e, rec); }
    return all;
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
  // That padding is compared on its own (padding top, padding bottom), as on the Figma side
  const pr = inner && pad === bs ? recordOf.get(inner) : undefined;
  if (pr) { delete pr.vals["padding top"]; delete pr.vals["padding bottom"]; }
  // Content: the union of what is shown inside the content box, going through plain wrappers
  const plain = (k: Element) => {
    // A column marked data-slot is Figma's SLOT: a box of its own, as on the Figma side (only frames and groups are see-through)
    if (k instanceof SVGElement || /^(IMG|VIDEO|INPUT|TEXTAREA|BUTTON|SELECT)$/.test(k.tagName) || !k.children.length || k.hasAttribute("data-slot")) return false;
    const ks = getComputedStyle(k);
    const hasText = [...k.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim());
    const border = ["top", "right", "bottom", "left"].some(side => px(ks.getPropertyValue(`border-${side}-width`)) > 0);
    return !hasText && !toHex(ks.backgroundColor) && !border;
  };
  const contentBoxes = (n: Element): DOMRect[] => [...n.children].filter(shown)
    .flatMap(k => (plain(k) ? contentBoxes(k) : [k.getBoundingClientRect()])).filter(k => k.width > 0);
  const kids = contentBoxes(box);
  /* The visible gap: the space between the first two children next to each
     other along each axis, whether made with gap, margins or padding. */
  /* As on the Figma side, a content box whose only child is a flex frame
     (Quote: the figure, Figma's "Content") spaces nothing itself: the gap is
     read from that child, and on down while each holds a single flex child.
     A block or a slot (data-slot: a Grid column, Figma's SLOT) is never see-through. */
  let spacer: Element = box;
  while (sectionLike) {
    const only = [...spacer.children].filter(shown);
    const next = only.length === 1 ? only[0] : null;
    const ns = next && getComputedStyle(next);
    if (!next || !ns || !/flex/.test(ns.display) || next.hasAttribute("data-figma") || next.hasAttribute("data-slot")) break;
    spacer = next;
  }
  const ss = getComputedStyle(spacer);
  const spaced = [...spacer.children].filter(flows).length;
  const direct = [...spacer.children].filter(shown).map(k => k.getBoundingClientRect()).filter(k => k.width > 0 && k.height > 0);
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
    /* The gap between the first two children; with fewer than two in flow it spaces nothing (null) */
    gap: null, rowGap: spaced < 2 ? null : visible("column") ?? px(ss.rowGap), columnGap: spaced < 2 ? null : visible("row") ?? px(ss.columnGap),
    radius: radiusKey(px(bs.borderTopLeftRadius), br.width, br.height),
    sets: sets as Record<SetName, Record<string, string>>,
    families: [...families], placeholders, leaves, records: records as Measure["records"],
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
  /* The roles in a label: Figma "text 2 (H1)" → t-h1; code "h1.header__title (t-h1)" → t-h1 */
  const roles = (label: string, figma: boolean) => label.split("; ")
    .map(l => /\(([^()]+)\)$/.exec(l)?.[1]).filter((x): x is string => !!x && !/^no /.test(x))
    .map(x => (figma ? textStyleClass(x) : x));
  for (const fv of onlyF) {
    // 1. By role: a Figma text style pairs with a code element of that .t-* class (a code-only value first)
    const want = roles(f[fv], true);
    const hasRole = (cv: string) => roles(c[cv], false).some(x => want.includes(x));
    const named = [...free].find(hasRole) ?? Object.keys(c).find(hasRole);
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

/** Pairs Figma leaves with code leaves of the same role, in order (longest common subsequence) */
export function pairLeaves(f: string[], c: string[]): Map<number, number> {
  const n = f.length, m = c.length, t = new Uint16Array((n + 1) * (m + 1)), at = (i: number, j: number) => i * (m + 1) + j;
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    t[at(i, j)] = f[i] === c[j] ? t[at(i + 1, j + 1)] + 1 : Math.max(t[at(i + 1, j)], t[at(i, j + 1)]);
  const out = new Map<number, number>();
  for (let i = 0, j = 0; i < n && j < m;) {
    if (f[i] === c[j]) { out.set(i, j); i++; j++; } else if (t[at(i + 1, j)] >= t[at(i, j + 1)]) i++; else j++;
  }
  return out;
}

/* Spacing, like with like (see SPACING_KINDS).
   1. Per layer: a Figma frame and a code element holding the same leaves (text
      paired by role and order, media) are the same layer. Their padding is
      compared side by side (all frames, or all elements, holding exactly those
      leaves: a chain of wrappers); their gaps only where their children hold
      the same leaves too, so a gap is compared with the gap between the same
      two things.
   2. Every value not compared that way is compared by axis against all of the
      other side's values on that axis (vertical: top and bottom padding and
      vertical gaps; horizontal: side padding and horizontal gaps), as a set: a
      value with no equal on its axis on the other side is a difference. */
export function compareSpacing(block: string, figma: Measure, code: Measure): Row[] {
  const rows: Row[] = [];
  const map = pairLeaves(figma.leaves ?? [], code.leaves ?? []);
  const keyF = (ls: number[]) => (ls.length && ls.every(i => map.has(i)) ? ls.map(i => map.get(i)!).sort((a, b) => a - b).join(",") : null);
  const keyC = (ls: number[]) => (ls.length ? [...ls].sort((a, b) => a - b).join(",") : null);
  type Side = { recs: SpacingRecord[]; key: (ls: number[]) => string | null; used: Set<string> };
  const F: Side = { recs: figma.records ?? [], key: keyF, used: new Set() };
  const C: Side = { recs: code.records ?? [], key: keyC, used: new Set() };
  const id = (side: Side, rec: SpacingRecord, k: string) => `${side.recs.indexOf(rec)}|${k}`;
  const group = (side: Side) => {
    const g = new Map<string, SpacingRecord[]>();
    for (const rec of side.recs) { const k = side.key(rec.leaves); if (k) g.set(k, [...(g.get(k) ?? []), rec]); }
    return g;
  };
  const gF = group(F), gC = group(C);
  const show = (vs: [number, string][]) => vs.map(([v, from]) => `${v}px (${from})`).join(", ");
  const PADS: SpacingKind[] = ["padding top", "padding right", "padding bottom", "padding left"];
  const GAPS: SpacingKind[] = ["vertical gap", "horizontal gap", "wrap gap", "columns"];
  const unit = (k: SpacingKind) => (k === "columns" ? "" : "px");
  for (const [key, fr] of gF) {
    const cr = gC.get(key);
    if (!cr) continue;
    for (const k of PADS) {
      const fv = fr.filter(x => x.vals[k] !== undefined), cv = cr.filter(x => x.vals[k] !== undefined);
      if (!fv.length || !cv.length) continue;
      fv.forEach(x => F.used.add(id(F, x, k))); cv.forEach(x => C.used.add(id(C, x, k)));
      const a = [...new Set(fv.map(x => x.vals[k]!))].sort(), b = [...new Set(cv.map(x => x.vals[k]!))].sort();
      if (a.join() !== b.join()) rows.push({ block, property: k, figma: show(fv.map(x => [x.vals[k]!, x.from])), code: show(cv.map(x => [x.vals[k]!, x.from])) });
    }
    /* Children in flow order: the leaves each holds ("_" for none: an icon, an image placeholder) */
    const parts = (side: Side, rec: SpacingRecord) => {
      const ks = rec.kids.map(l => (l.length ? side.key(l) : "_")); if (ks.some(x => x === null)) return null;
      return ks.join("|");
    };
    for (const f of fr) for (const c of cr) {
      const pf = parts(F, f);
      if (!pf || pf !== parts(C, c)) continue;
      for (const k of GAPS) {
        if (f.vals[k] === undefined || c.vals[k] === undefined || F.used.has(id(F, f, k)) || C.used.has(id(C, c, k))) continue;
        F.used.add(id(F, f, k)); C.used.add(id(C, c, k));
        if (f.vals[k] !== c.vals[k]) rows.push({ block, property: k, figma: `${f.vals[k]}${unit(k)} (${f.from})`, code: `${c.vals[k]}${unit(k)} (${c.from})` });
      }
    }
  }
  /* 2. The rest, by axis: the space between two things on a line or between
     lines can be made with padding on one side and a gap on the other (Project
     Details: Figma's 2xl gap under the placeholder is the textarea's bottom
     padding, which keeps it tall enough to type in) */
  const kindOf = (k: SpacingKind) => (/top|bottom|vertical|wrap/.test(k) ? "vertical" : "horizontal");
  const sets = (side: Side, onlyFree: boolean) => {
    const out: ValueSet = {};
    for (const rec of side.recs) for (const [k, v] of Object.entries(rec.vals) as [SpacingKind, number][]) {
      if (k === "columns" || (onlyFree && side.used.has(id(side, rec, k)))) continue; // a column count means something only between paired grids
      if (k === "wrap gap" && !rec.wrapped) continue; // a row that hasn't wrapped draws no gap between lines
      const value = `${kindOf(k)} ${v}${unit(k)}`;
      out[value] = addLabel(out[value], `${k}: ${rec.from}`);
    }
    return out;
  };
  const allF = sets(F, false), allC = sets(C, false), freeF = sets(F, true), freeC = sets(C, true);
  const onlyF = Object.keys(freeF).filter(v => !(v in allC)).sort(), onlyC = Object.keys(freeC).filter(v => !(v in allF)).sort();
  const list = (vs: string[], src: ValueSet) => vs.map(v => `${v} (${src[v]})`).join(", ") || "—";
  if (onlyF.length || onlyC.length) rows.push({ block, property: "spacing", figma: list(onlyF, freeF), code: list(onlyC, freeC) });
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
  /* A horizontal Figma row spaces items with the column gap, a vertical one
     with the row gap. A gap that spaces nothing (fewer than two children) is
     compared per layer instead (compareSpacing), where both sides' items are read. */
  num("gap", figma.gap, figma.axis === "row" ? code.columnGap : code.rowGap);
  if (figma.radius !== code.radius) rows.push({ block, property: "corner radius", figma: figma.radius, code: code.radius });
  for (const name of SET_NAMES) {
    const f = figma.sets[name], c = code.sets[name];
    if (name === "text styles") { rows.push(...pairTextStyles(block, f, c)); continue; }
    if (name === "spacing") { rows.push(...compareSpacing(block, figma, code)); continue; }
    const onlyF = Object.keys(f).filter(v => !(v in c)).sort(), onlyC = Object.keys(c).filter(v => !(v in f)).sort();
    const show = (vs: string[], src: Record<string, string>) => vs.map(v => `${v} (${src[v]})`).join(", ") || "—";
    if (onlyF.length || onlyC.length) rows.push({ block, property: name, figma: show(onlyF, f), code: show(onlyC, c) });
  }
  return rows;
}

/* The blocks of a page (its component, or a preview instance), in order: its visible instances, going into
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

/** "Breakpoint=Desktop, Service=Design" → { Breakpoint: "Desktop", Service: "Design" } */
export function variantProps(name: string): Record<string, string> {
  return Object.fromEntries(name.split(",").map(p => p.split("=").map(s => s.trim())).filter(p => p.length === 2));
}
