/* Figma REST API access for the Figma match check (tests/figma/).
   Runs once per test run (global-setup.ts) and writes everything the tests
   need to .figma-cache/figma.json, so the tests themselves make no requests.

   - Webpage frames: every FRAME whose name starts with "/" on any page of the
     design file, including frames inside Figma sections (walked level by level).
   - Component sets used by those frames, with their variants and the
     variable modes set on them or their parents (for light/dark).
   - The library's variables: the Responsive collection (Desktop / Tablet /
     Mobile values) and the collections' modes (to tell light from dark). */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { BREAKPOINTS, figmaBlocks, hex, type ColourTable, type SizeTable } from "./compare";

export const DESIGN_FILE = "jflBE0QjXmZldgiO0i8i8t";
export const LIBRARY_FILE = "Cqgnv95u1nRFuvZmxSLy0S";
/* Two /contact/ frames exist in Figma; the drift log records that code follows this one. */
export const PINNED: Record<string, string> = { "/contact/": "1:1929" };
export const CACHE = ".figma-cache/figma.json";

export type Node = {
  id: string; name: string; type: string; visible?: boolean; opacity?: number;
  children?: Node[]; componentId?: string;
  absoluteBoundingBox?: { x: number; y: number; width: number; height: number };
  layoutMode?: "NONE" | "HORIZONTAL" | "VERTICAL" | "GRID";
  primaryAxisAlignItems?: string; counterAxisAlignContent?: string; layoutWrap?: string; clipsContent?: boolean;
  layoutSizingVertical?: string; layoutSizingHorizontal?: string; layoutPositioning?: "AUTO" | "ABSOLUTE";
  paddingTop?: number; paddingBottom?: number; paddingLeft?: number; paddingRight?: number;
  itemSpacing?: number; counterAxisSpacing?: number; gridRowGap?: number; gridColumnGap?: number;
  cornerRadius?: number; rectangleCornerRadii?: number[];
  fills?: Paint[]; strokes?: Paint[]; strokeWeight?: number;
  style?: TypeStyle; styleOverrideTable?: Record<string, Partial<TypeStyle> & { fills?: Paint[] }>;
  explicitVariableModes?: Record<string, string>;
  /** Instances: the component property values set on this instance (a boolean hides or shows a layer) */
  componentProperties?: Record<string, { type: string; value: unknown }>;
  /** Layers inside a component: which component property drives which field (e.g. visible → "Title#740:0") */
  componentPropertyReferences?: Record<string, string>;
  /** Variables bound on the layer itself. On a text layer, fontSize holds one alias per text run, and is
     bound on top of the text style (Image and Text's Primary: Large Body with its size bound to Components/Card/title-type) */
  boundVariables?: { fontSize?: Alias | Alias[] };
};
export type Alias = { type?: string; id: string };
export type Paint = { type: string; visible?: boolean; opacity?: number; color?: { r: number; g: number; b: number; a: number }; boundVariables?: { color?: { id: string } } };
export type TypeStyle = {
  fontFamily?: string; fontSize?: number; fontWeight?: number; lineHeightPx?: number; letterSpacing?: number;
  /** "PIXELS" or a percentage of the font size ("FONT_SIZE_%", "INTRINSIC_%") */
  lineHeightUnit?: string; lineHeightPercentFontSize?: number;
  /** The variables bound in the style (or the run's override) */
  boundVariables?: { fontSize?: Alias | Alias[] };
};

export type Frame = { address: string; id: string; theme: string; node: Node };
/** theme: light or dark per variant id, from the variable modes on it and its parents */
export type ComponentSet = { id: string; name: string; themes: Record<string, string>; node: Node };
export type ResponsiveVar = { name: string; cssVar: string | null; values: Record<string, number | string | null> };
export type Cache = {
  frames: Record<string, Frame>;
  /** component id → its name and component set id (if it is a variant) */
  components: Record<string, { name: string; setId?: string }>;
  /** component set id → its name (every set used by the frames, read or not) */
  setNames: Record<string, string>;
  sets: Record<string, ComponentSet>;
  responsive: ResponsiveVar[] | null;
  /** Library colour variables resolved per theme, for colours bound in Figma */
  colours: ColourTable;
  /** Number variables resolved per breakpoint, for font sizes bound in Figma */
  sizes: SizeTable;
  errors: string[];
  warnings: string[];
};

const API = "https://api.figma.com/v1";

async function get<T>(path: string): Promise<T> {
  const token = process.env.FIGMA_TOKEN;
  if (!token) throw new Error("FIGMA_TOKEN is missing. Set the FIGMA_TOKEN repository secret (CI) or environment variable (local).");
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(API + path, { headers: { "X-Figma-Token": token } });
    if (res.status === 429 && attempt < 5) {
      const wait = Number(res.headers.get("retry-after") || 0) * 1000 || 2000 * 2 ** attempt;
      await new Promise(r => setTimeout(r, Math.min(wait, 60000)));
      continue;
    }
    if (!res.ok) throw Object.assign(new Error(`Figma API ${res.status} on ${path.split("?")[0]}: ${(await res.text()).slice(0, 300)}`), { status: res.status });
    return res.json() as Promise<T>;
  }
}

type NodesResponse = { nodes: Record<string, { document: Node; components?: Record<string, { name: string; componentSetId?: string }> } | null> };
type FileResponse = {
  document: Node;
  components?: Record<string, { name: string; componentSetId?: string; remote?: boolean }>;
  componentSets?: Record<string, { key: string; name: string; remote?: boolean }>;
};

/* Batched GET /nodes (ids in groups, to keep URLs short). */
async function nodes(file: string, ids: string[], depth?: number) {
  const out: NodesResponse["nodes"] = {};
  for (let i = 0; i < ids.length; i += 40) {
    const q = `ids=${encodeURIComponent(ids.slice(i, i + 40).join(","))}${depth ? `&depth=${depth}` : ""}`;
    Object.assign(out, (await get<NodesResponse>(`/files/${file}/nodes?${q}`)).nodes);
  }
  return out;
}

/* Walk every page except "Archive" (archived frames aren't the live design),
   going into sections (any depth), collecting top-level frames whose name
   starts with "/". depth=2 on the file is not enough: it misses frames that
   sit inside sections. */
async function findPageFrames(errors: string[], warnings: string[]) {
  const top = await get<FileResponse>(`/files/${DESIGN_FILE}?depth=1`);
  const found: { address: string; id: string; width: number }[] = [];
  let queue = (top.document.children ?? []).filter(p => !/^archive$/i.test(p.name.trim())).map(p => p.id);
  while (queue.length) {
    const res = await nodes(DESIGN_FILE, queue, 1);
    queue = [];
    for (const entry of Object.values(res)) {
      for (const child of entry?.document.children ?? []) {
        if (child.type === "SECTION") queue.push(child.id);
        else if (child.type === "FRAME" && child.name.startsWith("/")) found.push({ address: child.name.trim(), id: child.id, width: child.absoluteBoundingBox?.width ?? 0 });
      }
    }
  }
  const byAddress = new Map<string, string[]>();
  for (const f of found) byAddress.set(f.address, [...(byAddress.get(f.address) ?? []), f.id]);
  const width = (id: string) => found.find(f => f.id === id)?.width ?? 0;
  const chosen: Record<string, string> = {};
  for (const [address, ids] of byAddress) {
    if (ids.length === 1) { chosen[address] = ids[0]; continue; }
    const pin = PINNED[address];
    /* A page drawn at each breakpoint (Desktop 1280, plus Tablet and Mobile page
       frames under the same address, as /work/tax-traders/ is) is one page: the
       Desktop frame is the one 1280 or wider. Blocks at 640 and 320 are still
       compared with their component's variants. */
    const desktop = ids.filter(id => width(id) >= 1280);
    if (!pin && desktop.length === 1) {
      chosen[address] = desktop[0];
      warnings.push(`${address}: ${ids.length} frames share the address; using the Desktop frame ${desktop[0]} (the others are narrower breakpoint frames).`);
      continue;
    }
    if (pin && ids.includes(pin)) {
      chosen[address] = pin;
      warnings.push(`Figma has ${ids.length} frames named ${address} (${ids.join(", ")}). Using ${pin}, as recorded in the drift log. Delete the other frame in Figma.`);
    } else {
      errors.push(`Figma has ${ids.length} frames named ${address} (${ids.join(", ")}). Each address must be used once.`);
    }
  }
  return chosen;
}

/* GET /files?ids= returns the requested nodes with their parents, so the
   variable modes set on a parent (page, section) can be read. */
async function withAncestors(file: string, ids: string[]) {
  const res = await get<FileResponse>(`/files/${file}?ids=${encodeURIComponent(ids.join(","))}`);
  const found: Record<string, { node: Node; modes: Record<string, string> }> = {};
  const walk = (n: Node, modes: Record<string, string>) => {
    const here = { ...modes, ...(n.explicitVariableModes ?? {}) };
    if (ids.includes(n.id)) found[n.id] = { node: n, modes: here };
    else n.children?.forEach(c => walk(c, here));
  };
  walk(res.document, {});
  return { found, components: res.components ?? {}, componentSets: res.componentSets ?? {} };
}

type LocalVariables = { meta: {
  variables: Record<string, { id: string; key?: string; name: string; variableCollectionId: string; resolvedType: string; valuesByMode: Record<string, unknown>; codeSyntax?: { WEB?: string } }>;
  variableCollections: Record<string, { id: string; name: string; key?: string; defaultModeId: string; modes: { modeId: string; name: string }[] }>;
} };
type PublishedVariables = { meta: { variableCollections: Record<string, { id: string; subscribed_id: string; name: string }> } };

/* Mode id → mode name, for every collection, keyed by both the library's own
   collection id and the id other files use for it (subscribed id). */
function modeNamer(local: LocalVariables | null, published: PublishedVariables | null) {
  const byCollection = new Map<string, Map<string, string>>();
  if (local) for (const c of Object.values(local.meta.variableCollections)) {
    const modes = new Map(c.modes.map(m => [m.modeId, m.name]));
    byCollection.set(c.id, modes);
    const pub = published && Object.values(published.meta.variableCollections).find(p => p.id === c.id);
    if (pub) byCollection.set(pub.subscribed_id, modes);
  }
  return (modes: Record<string, string>): string | null => {
    for (const [collection, modeId] of Object.entries(modes)) {
      const known = byCollection.get(collection) ?? [...byCollection.entries()].find(([id]) => collection.endsWith(id) || id.endsWith(collection))?.[1];
      const name = known?.get(modeId) ?? known?.get(modeId.split("/").pop()!);
      if (name && /^(light|dark)$/i.test(name)) return name.toLowerCase();
    }
    return null;
  };
}

/* The Responsive collection's modes, matched to Desktop / Tablet / Mobile by
   name (case-insensitive, contains), so "💻 Desktop" or "desktop 1280" work.
   Any mode that can't be matched is reported with the real names. */
export function responsiveVars(local: LocalVariables, errors: string[]): ResponsiveVar[] {
  const { variables, variableCollections } = local.meta;
  const responsive = Object.values(variableCollections).find(c => c.name === "Responsive");
  if (!responsive) throw new Error('The DC Design System library has no "Responsive" variable collection.');
  const wanted = ["Desktop", "Tablet", "Mobile"];
  const modeFor = Object.fromEntries(wanted.map(w => [w, responsive.modes.find(m => m.name.toLowerCase().includes(w.toLowerCase()))]));
  const unmatched = wanted.filter(w => !modeFor[w]);
  if (unmatched.length) errors.push(`The Responsive collection's modes are named ${responsive.modes.map(m => `"${m.name}"`).join(", ")}; none matches ${unmatched.join(", ")}.`);
  const resolve = (value: unknown, modeId: string, seen = 0): number | string | null => {
    if (value && typeof value === "object" && (value as { type?: string }).type === "VARIABLE_ALIAS") {
      const id = (value as { id: string }).id;
      const target = variables[id] ?? Object.values(variables).find(v => v.id === id);
      if (!target || seen > 10) return null;
      const coll = variableCollections[target.variableCollectionId];
      const next = target.valuesByMode[modeId] ?? target.valuesByMode[coll.defaultModeId];
      return resolve(next, modeId, seen + 1);
    }
    return typeof value === "number" || typeof value === "string" ? value : null;
  };
  return Object.values(variables)
    .filter(v => v.variableCollectionId === responsive.id && v.resolvedType === "FLOAT")
    .map(v => ({
      name: v.name,
      cssVar: v.codeSyntax?.WEB?.match(/--[\w-]+/)?.[0] ?? null,
      values: Object.fromEntries(wanted.filter(w => modeFor[w]).map(w => [w, resolve(v.valuesByMode[modeFor[w]!.modeId], modeFor[w]!.modeId)])),
    }));
}

/* Every library colour variable resolved for Light and Dark. A collection with a
   mode named like the theme uses it; others (Primitaves) use their default.
   Keyed by variable key (how other files refer to it) and by id. */
export function colourTable(local: LocalVariables): ColourTable {
  const { variables, variableCollections } = local.meta;
  const modeOf = (collectionId: string, theme: string) => {
    const c = variableCollections[collectionId];
    return c?.modes.find(m => m.name.toLowerCase().includes(theme))?.modeId ?? c?.defaultModeId;
  };
  const byId = Object.fromEntries(Object.values(variables).map(v => [v.id, v]));
  const resolve = (id: string, theme: string, seen = 0): string | undefined => {
    const v = byId[id] ?? variables[id];
    if (!v || seen > 10) return undefined;
    const value = v.valuesByMode[modeOf(v.variableCollectionId, theme)!] as { type?: string; id?: string; r?: number; g?: number; b?: number; a?: number } | undefined;
    if (!value || typeof value !== "object") return undefined;
    if (value.type === "VARIABLE_ALIAS") return resolve(value.id!, theme, seen + 1);
    return value.r !== undefined ? hex(value as { r: number; g: number; b: number; a: number }) : undefined;
  };
  const table: ColourTable = {};
  for (const v of Object.values(variables)) {
    if (v.resolvedType !== "COLOR") continue;
    const entry = { light: resolve(v.id, "light"), dark: resolve(v.id, "dark") };
    table[v.id] = entry;
    if (v.key) table[v.key] = entry;
  }
  return table;
}

/* Every number variable resolved for Desktop, Tablet and Mobile: a variable in
   the Responsive collection takes that breakpoint's mode (matched by name, as in
   responsiveVars), any other its collection's default mode; aliases are followed
   the same way. Keyed by variable key (how other files refer to it) and by id.
   Used for a font size bound to a variable, which Figma draws in the mode the
   frame is in, so the check reads it in the breakpoint it compares. */
export function sizeTable(local: LocalVariables): SizeTable {
  const { variables, variableCollections } = local.meta;
  const byId = Object.fromEntries(Object.values(variables).map(v => [v.id, v]));
  const modeOf = (collectionId: string, breakpoint: string) => {
    const c = variableCollections[collectionId];
    if (c?.name !== "Responsive") return c?.defaultModeId;
    return c.modes.find(m => m.name.toLowerCase().includes(breakpoint.toLowerCase()))?.modeId;
  };
  const resolve = (id: string, breakpoint: string, seen = 0): number | undefined => {
    const v = byId[id] ?? variables[id];
    const mode = v && modeOf(v.variableCollectionId, breakpoint);
    if (!v || !mode || seen > 10) return undefined;
    const value = v.valuesByMode[mode] as number | { type?: string; id?: string } | undefined;
    if (typeof value === "number") return value;
    return value?.type === "VARIABLE_ALIAS" ? resolve(value.id!, breakpoint, seen + 1) : undefined;
  };
  const table: SizeTable = {};
  for (const v of Object.values(variables)) {
    if (v.resolvedType !== "FLOAT") continue;
    const entry = Object.fromEntries(BREAKPOINTS.map(b => [b, resolve(v.id, b)]).filter(([, n]) => n !== undefined));
    table[v.id] = entry;
    if (v.key) table[v.key] = entry;
  }
  return table;
}

export async function fetchFigma(): Promise<Cache> {
  const errors: string[] = [];
  const warnings: string[] = [];

  /* Library variables (Enterprise-only endpoint). Without them the Responsive
     check cannot run, which fails the check rather than passing silently. */
  let local: LocalVariables | null = null;
  let published: PublishedVariables | null = null;
  try {
    local = await get<LocalVariables>(`/files/${LIBRARY_FILE}/variables/local`);
    published = await get<PublishedVariables>(`/files/${LIBRARY_FILE}/variables/published`).catch(() => null);
  } catch (e) {
    errors.push(`Could not read the DC Design System variables (${(e as Error).message}). The Figma variables API needs an Enterprise plan and a token that can open the library file.`);
  }
  const modeName = modeNamer(local, published);
  // Colour variables local to the design file (not in the library), such as the Quote attribution's
  const designLocal = await get<LocalVariables>(`/files/${DESIGN_FILE}/variables/local`).catch(() => null);

  const frameIds = await findPageFrames(errors, warnings);
  const framesRes = await withAncestors(DESIGN_FILE, Object.values(frameIds));
  const frames: Record<string, Frame> = {};
  for (const [address, id] of Object.entries(frameIds)) {
    const f = framesRes.found[id];
    if (!f) { errors.push(`Frame ${address} (${id}) could not be read.`); continue; }
    const theme = modeName(f.modes);
    if (!theme) warnings.push(`${address}: no light/dark mode found on the frame or its parents; assuming dark (the site default).`);
    frames[address] = { address, id, theme: theme ?? "dark", node: f.node };
  }

  /* Component sets used by the page blocks, local to the design file or
     published from a library. */
  const components: Cache["components"] = {};
  for (const [id, c] of Object.entries(framesRes.components)) components[id] = { name: c.name, setId: c.componentSetId };
  const sets: Record<string, ComponentSet> = {};
  const toSet = (id: string, f: { node: Node; modes: Record<string, string> }): ComponentSet => ({
    id, name: f.node.name, node: f.node,
    themes: Object.fromEntries((f.node.children ?? []).map(v => [v.id, modeName({ ...f.modes, ...(v.explicitVariableModes ?? {}) }) ?? "dark"])),
  });
  // Only the page blocks' sets: nested components (such as Client Logo) aren't compared on their own
  const blockComponents = Object.values(frames).flatMap(f => figmaBlocks(f.node)).map(b => b.componentId).filter((c): c is string => !!c);
  const setIds = [...new Set(blockComponents.map(c => components[c]?.setId).filter((s): s is string => !!s))];
  const localIds = setIds.filter(id => !framesRes.componentSets[id]?.remote);
  if (localIds.length) {
    const res = await withAncestors(DESIGN_FILE, localIds);
    for (const [id, f] of Object.entries(res.found)) sets[id] = toSet(id, f);
  }
  for (const id of setIds.filter(id => framesRes.componentSets[id]?.remote)) {
    try {
      const meta = await get<{ meta: { file_key: string; node_id: string } }>(`/component_sets/${framesRes.componentSets[id].key}`);
      const res = await withAncestors(meta.meta.file_key, [meta.meta.node_id]);
      const f = res.found[meta.meta.node_id];
      if (f) sets[id] = toSet(id, f);
    } catch (e) {
      const scope = (e as { status?: number }).status === 403 ? " The token also needs the library_assets:read scope to read published component sets." : "";
      errors.push(`Component set ${framesRes.componentSets[id].name} could not be read: ${(e as Error).message}${scope}`);
    }
  }

  const setNames: Record<string, string> = Object.fromEntries(Object.entries(framesRes.componentSets).map(([id, c]) => [id, c.name]));
  return { frames, components, setNames, sets, responsive: local ? responsiveVars(local, errors) : null, colours: { ...(designLocal ? colourTable(designLocal) : {}), ...(local ? colourTable(local) : {}) },
    sizes: { ...(designLocal ? sizeTable(designLocal) : {}), ...(local ? sizeTable(local) : {}) }, errors, warnings };
}

export function writeCache(cache: Cache) {
  mkdirSync(dirname(CACHE), { recursive: true });
  writeFileSync(CACHE, JSON.stringify(cache));
}
