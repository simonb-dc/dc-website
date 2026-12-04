/* Tags and page themes, derived from the DC-Website Figma file. Pure
   functions, used by pull-figma-content.mjs and tested without a token by
   tests/pull-tags.spec.ts.

   Tags: the one source is the Filter component on /work/ (78:10979). Its pills
   in order are the tags, after the pill drawn in the Selected state (the
   Filter's "All" reset, selected by default). Each tag's group is the Service
   Section on /services/ that shows its label (the section's Service property
   is the group id, as services.json uses it). Slugs come from the labels.

   A renamed tag keeps working at its old address: each pill is remembered by
   its node id inside the Filter (figmaId); when a pill's slug changes, the old
   slug is added to tag-redirects.json and every stored slug is migrated. */

export const slugify = s => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const visible = n => n.visible !== false;
const shownText = n => !visible(n) ? [] : n.type === "TEXT" ? (n.characters?.trim() ? [n.characters.trim()] : []) : (n.children ?? []).flatMap(shownText);
/** The variant properties of a component name such as "State=Selected" */
const variant = name => Object.fromEntries(String(name ?? "").split(",").map(p => p.split("=").map(s => s.trim())).filter(p => p.length === 2));
/** Last segment of an instance child id: stable while the Filter component keeps that pill */
export const pillId = id => String(id).split(";").pop();

/**
 * The Filter's tag pills, in order, without its Selected ("All") pill.
 * @param {any} filter  the Filter instance node
 * @param {Record<string, { name: string }>} components  the REST response's components map
 * @returns {{ label: string, figmaId: string, layer: string }[]}
 */
export function filterPills(filter, components) {
  const pills = (filter.children ?? []).filter(c => visible(c) && c.type === "INSTANCE");
  const selected = pills.filter(p => variant(components[p.componentId]?.name).State === "Selected");
  if (selected.length !== 1) throw new Error(`The Filter (${filter.id}) must show exactly one pill in the Selected state (its "All" reset); it shows ${selected.length}.`);
  const out = [];
  for (const p of pills) {
    if (p === selected[0]) continue;
    const label = shownText(p).join(" ");
    if (!label) throw new Error(`Filter pill ${p.id} has no label.`);
    out.push({ label, figmaId: pillId(p.id), layer: p.name });
  }
  const dupes = out.map(t => slugify(t.label)).filter((s, i, a) => a.indexOf(s) !== i);
  if (dupes.length) throw new Error(`The Filter has two tags with the slug ${dupes.join(", ")}.`);
  return out;
}

/**
 * Tag label → group id, from the Service Section instances on /services/.
 * @param {any[]} sections  Service Section instances
 * @param {Record<string, { name: string }>} components
 * @param {string[]} groups  the group ids (services.json ids)
 */
export function serviceGroups(sections, components, groups) {
  const byLabel = {};
  for (const s of sections) {
    const group = String(variant(components[s.componentId]?.name).Service ?? "").toLowerCase();
    if (!groups.includes(group)) throw new Error(`Service Section ${s.id}: its Service property "${group}" is not a services.json id (${groups.join(", ")}).`);
    const tagsNode = findTags(s);
    if (!tagsNode) throw new Error(`Service Section ${s.id} (${group}) shows no tags.`);
    for (const label of tagsNode.children.filter(visible).map(c => shownText(c).join(" ")).filter(Boolean)) {
      if (byLabel[label] && byLabel[label] !== group) throw new Error(`Tag "${label}" shows in two Service Sections (${byLabel[label]}, ${group}).`);
      byLabel[label] = group;
    }
  }
  return byLabel;
}
function findTags(n) {
  for (const c of n.children ?? []) {
    if (!visible(c)) continue;
    if (c.type === "INSTANCE" && /^\.?tags$/i.test(c.name)) return c;
    const deeper = findTags(c);
    if (deeper) return deeper;
  }
  return null;
}

/**
 * The new tags.json and the redirects to add.
 * - A pill already known by figmaId whose slug changed: redirect old → new.
 * - First run (no figmaId stored yet): the pills are matched to the stored tags
 *   by position, and each match must agree with the pill's layer name, which
 *   Figma keeps when only the label text is edited ("Tag / Graphic Design"
 *   labelled "Design"). A disagreement stops the pull: nothing is guessed.
 * @param {{ slug: string, label: string, group: string, figmaId?: string }[]} previous
 * @param {{ label: string, figmaId: string, layer: string }[]} pills
 * @param {Record<string, string>} groupOf  label → group
 * @param {{ from: string, to: string }[]} redirects  stored redirects
 */
export function nextTags(previous, pills, groupOf, redirects) {
  const missing = pills.filter(p => !groupOf[p.label]).map(p => p.label);
  if (missing.length) throw new Error(`Filter tags shown in no Service Section: ${missing.join(", ")}.`);
  const extra = Object.keys(groupOf).filter(l => !pills.some(p => p.label === l));
  if (extra.length) throw new Error(`Service Section tags that are not in the Filter: ${extra.join(", ")}.`);
  const tags = pills.map(p => ({ slug: slugify(p.label), label: p.label, group: groupOf[p.label], figmaId: p.figmaId }));

  const renamed = [];
  const known = previous.some(t => t.figmaId);
  if (known) {
    for (const t of tags) {
      const old = previous.find(o => o.figmaId === t.figmaId);
      if (old && old.slug !== t.slug) renamed.push({ from: old.slug, to: t.slug });
    }
  } else {
    if (previous.length !== pills.length) throw new Error(`First tag migration: tags.json has ${previous.length} tags, the Filter ${pills.length}. Match them by hand once.`);
    pills.forEach((p, i) => {
      const fromLayer = slugify(p.layer.replace(/^tag\s*\/\s*/i, ""));
      if (fromLayer !== previous[i].slug) throw new Error(`First tag migration: Filter pill ${i + 1} (${p.figmaId}, layer "${p.layer}") does not match tags.json's "${previous[i].slug}" at that position.`);
      if (previous[i].slug !== tags[i].slug) renamed.push({ from: previous[i].slug, to: tags[i].slug });
    });
  }

  // A redirect never shadows a current slug, and chains collapse (a → b, b → c becomes a → c, b → c)
  const slugs = new Set(tags.map(t => t.slug));
  let all = [...redirects, ...renamed];
  for (const r of renamed) all = all.map(x => (x.to === r.from ? { from: x.from, to: r.to } : x));
  all = all.filter((x, i) => !slugs.has(x.from) && x.from !== x.to && all.findIndex(y => y.from === x.from) === i);
  for (const x of all) if (!slugs.has(x.to)) throw new Error(`Redirect ${x.from} → ${x.to}: ${x.to} is not a tag.`);
  return { tags, redirects: all, renamed };
}

/** Slugs with every redirect applied, order and duplicates kept tidy */
export function migrateSlugs(slugs, redirects) {
  const to = Object.fromEntries(redirects.map(r => [r.from, r.to]));
  const out = [];
  for (const s of slugs) { const m = to[s] ?? s; if (!out.includes(m)) out.push(m); }
  return out;
}

/**
 * light or dark: the Tokens collection mode a page component is set to (or
 * inherits from its section or Figma page).
 * @param {Record<string, string>} modes  collection id → mode id
 * @param {Record<string, { id: string, name: string, modes: { modeId: string, name: string }[] }>} collections  the file's variables/local collections
 */
export function themeOf(modes, collections) {
  for (const [collection, modeId] of Object.entries(modes ?? {})) {
    const c = collections[collection] ?? Object.values(collections).find(x => x.id === collection);
    const name = c?.modes.find(m => m.modeId === modeId)?.name ?? "";
    if (/^(light|dark)$/i.test(name)) return name.toLowerCase();
  }
  return null;
}
