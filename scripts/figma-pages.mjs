/* Where the pages are in the DC-Website Figma file (2 Dec 2026 on). Shared by
   the content pull (pull-figma-content.mjs, pull-case-studies.mjs) and the
   Figma match check (tests/figma/figma-api.ts).

   Each page is a COMPONENT drawn at 1280 and named by its address ("/",
   "/work/forsyth-barr/"). Beside it sit two INSTANCES of that component with
   the same name: the Tablet preview (640 wide) and the Mobile preview (320
   wide). Only the component is the page and its content source; the instances
   are previews, never a page. The check compares 640 and 320 with them.

   A FRAME named "/…" (the old page structure) is not a page: it is reported
   and ignored. */

/** Preview widths, matched within a pixel */
export const PREVIEW_WIDTHS = { Tablet: 640, Mobile: 320 };

/**
 * Pure: sorts the top-level nodes of the design file's pages (sections already
 * opened) into pages and previews.
 * @param {Array<{ id: string, name: string, type: string, componentId?: string, absoluteBoundingBox?: { width: number }, explicitVariableModes?: Record<string, string>, modes?: Record<string, string> }>} nodes
 * @param {{ modeName?: (modes: Record<string, string>) => string | null, needPreviews?: boolean }} [o]
 *   modeName: names an instance's Responsive mode (Desktop / Tablet / Mobile), when the library's modes are known.
 *   needPreviews: a page without its Tablet or Mobile preview is an error (the check); the pull only needs the component.
 * @returns {{ pages: Record<string, { id: string, width: number, modes: Record<string, string>, Tablet?: string, Mobile?: string }>, errors: string[], warnings: string[] }}
 */
export function classifyPages(nodes, o = {}) {
  const errors = [], warnings = [];
  const isAddress = n => typeof n.name === "string" && n.name.trim().startsWith("/");
  const width = n => n.absoluteBoundingBox?.width ?? 0;
  const components = nodes.filter(n => n.type === "COMPONENT" && isAddress(n));
  const byAddress = new Map();
  for (const c of components) byAddress.set(c.name.trim(), [...(byAddress.get(c.name.trim()) ?? []), c]);
  const pages = {};
  for (const [address, list] of byAddress) {
    if (list.length > 1) { errors.push(`Figma has ${list.length} page components named ${address} (${list.map(c => c.id).join(", ")}). Each address must be used once.`); continue; }
    pages[address] = { id: list[0].id, width: width(list[0]), modes: list[0].modes ?? list[0].explicitVariableModes ?? {} };
    if (width(list[0]) < 1280) warnings.push(`${address}: the page component ${list[0].id} is ${width(list[0])} wide, not 1280.`);
  }
  const byId = new Map(components.map(c => [c.id, c]));
  for (const n of nodes.filter(n => n.type === "INSTANCE" && isAddress(n))) {
    const main = byId.get(n.componentId ?? "");
    if (!main) { warnings.push(`${n.name.trim()} (${n.id}) is an instance of no page component in this file; ignored.`); continue; }
    const address = main.name.trim();
    if (n.name.trim() !== address) { errors.push(`The preview ${n.id} is named ${n.name.trim()} but is an instance of ${address}.`); continue; }
    const page = pages[address];
    if (!page) continue; // a duplicate address, already reported
    const w = width(n);
    const bySize = Object.entries(PREVIEW_WIDTHS).find(([, pw]) => Math.abs(w - pw) <= 1)?.[0];
    const byMode = o.modeName?.(n.explicitVariableModes ?? {}) ?? null;
    if (byMode && bySize && byMode !== bySize) { errors.push(`${address}: the preview ${n.id} is ${w} wide (${bySize}) but set to the ${byMode} mode.`); continue; }
    const mode = bySize ?? (byMode && byMode !== "Desktop" ? byMode : null);
    if (!mode) { warnings.push(`${address}: the preview ${n.id} is ${w} wide, neither 640 nor 320; ignored.`); continue; }
    if (page[mode]) { errors.push(`${address} has two ${mode} previews (${page[mode]}, ${n.id}).`); continue; }
    page[mode] = n.id;
  }
  if (o.needPreviews) {
    for (const [address, page] of Object.entries(pages)) {
      for (const mode of Object.keys(PREVIEW_WIDTHS)) {
        if (!page[mode]) errors.push(`${address} has no ${mode} preview (an instance of the page component, ${PREVIEW_WIDTHS[mode]} wide).`);
      }
    }
  }
  for (const f of nodes.filter(n => n.type === "FRAME" && isAddress(n))) {
    warnings.push(`${f.name.trim()} (${f.id}) is a frame, not a page component; ignored (pages are components now).`);
  }
  return { pages, errors, warnings };
}

/**
 * Reads the design file's pages (every Figma page except Archive, or only those
 * `pageFilter` accepts), going into sections at any depth, and classifies the
 * top-level nodes with classifyPages.
 * @param {(path: string) => Promise<any>} api  GET on https://api.figma.com/v1
 * @param {string} file
 * @param {{ pageFilter?: (name: string) => boolean } & Parameters<typeof classifyPages>[1]} [o]
 */
export async function findPages(api, file, o = {}) {
  const top = await api(`/files/${file}?depth=1`);
  const accept = o.pageFilter ?? (name => !/^archive$/i.test(name.trim()));
  /* Variable modes set on a Figma page or section apply to everything in it:
     each node gets `modes`, its own explicit modes over its parents'. */
  const inherited = new Map();
  const canvases = (top.document.children ?? []).filter(p => accept(p.name));
  for (const p of canvases) inherited.set(p.id, { ...(p.explicitVariableModes ?? {}) });
  let queue = canvases.map(p => p.id);
  const nodes = [];
  while (queue.length) {
    const ids = queue;
    queue = [];
    for (let i = 0; i < ids.length; i += 40) {
      const res = await api(`/files/${file}/nodes?ids=${encodeURIComponent(ids.slice(i, i + 40).join(","))}&depth=1`);
      for (const [id, entry] of Object.entries(res.nodes)) {
        const parent = { ...(inherited.get(id) ?? {}), ...(entry?.document.explicitVariableModes ?? {}) };
        for (const c of entry?.document.children ?? []) {
          const modes = { ...parent, ...(c.explicitVariableModes ?? {}) };
          if (c.type === "SECTION") { inherited.set(c.id, modes); queue.push(c.id); }
          else nodes.push({ ...c, modes });
        }
      }
    }
  }
  return classifyPages(nodes, o);
}
