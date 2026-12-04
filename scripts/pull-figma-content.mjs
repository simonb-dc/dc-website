/* Pull card content from the DC-Website Figma file into the site's data files
   and images. Run with FIGMA_TOKEN set: `npm run pull:figma`. The "Pull content
   from Figma" GitHub Action runs this and opens a pull request with the result.

   What it reads (Figma is the source of truth for this content):
   Pages: each page is a COMPONENT named by its address (1280); the 640 and
   320 instances beside it are previews and are never read (figma-pages.mjs).

   - Wider Team on /about-us/ (the Wider Team block in its page component): each visible ".Team Member"'s Name,
     Role, Location, Bio (property "Bio#322:0") and photo (the "Image" layer's
     image fill, centre-cropped to a 448px square WebP: 2x the 224px slot).
     → src/data/wider-team.json and public/assets/img/team/<slug>.webp
   - Staff Grid, Image Grid, Work Feature, Related and Offices: each visible
     card's location line (Secondary › Location) and tags (.Tags), only where
     the page shows them.
     → `location` on the matching entry in work.json, leadership.json or
       offices.json, matched by card title; tags in work.json (Figma's tags lead,
       missing ones are added; fails if the card can't show Figma's set); and
       src/data/card-display.json, which says per block whether its cards show
       location and tags (from the page instance's Location and Tags settings).
     And each work card's Video URL property → `video` on the work.json entry
       (Framerate embed URLs only; "none" or anything else leaves it out, reported;
       checked with Framerate's oEmbed API: a missing or private video is left
       out, reported; one that can't be checked stops the pull).

   - Team Section ("Who you'll hear from", in Contact): every variant of the
     component set the /contact/ page's Team Section instance comes from
     (Location × Responsive). Per location: its id (the Location property), its
     tab label (the selected tab), the person's name and role (the card's text
     layers in reading order) and photo, read by position, never layer names;
     Desktop, Tablet and Mobile must agree. Team order is the tab order.
     → src/data/team.json (alt text is the name) and
       public/assets/img/contact/<slug>.webp (384 square: 2x the 192 slot)

   - Case study pages: every page component named /work/<slug>/ on the Case studies page
     → src/data/case-studies/<slug>.json, their images and `href` on the
       matching work.json projects (see pull-case-studies.mjs, which also
       writes the per-page report to figma-pull-report.md).

   - New Work cards: an Image Grid card on /work/ that work.json doesn't have
     is added when a case study page has its title (newWorkCard), at its Figma
     position, linked to that page: title, subtitle (Secondary), Figma's tags,
     and its image (800 wide, cover-cropped to the slot) → public/assets/img/work/<slug>.webp.
     Alt text is the card title (listed in figma-pull-report.md to replace).

   `--only=team`, `--only=team-section`, `--only=case-studies` or `--only=cards` runs one part.
   `--dry-run` reads and checks everything and lists what would change, writing nothing. Writes a data file only when its content changes. Fails on a tag label that
   isn't in tags.json, or a card that matches no entry and can't be added
   (no case study page with its title, or not in the Work page's Image Grid). */
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { framerateVideo, newWorkCard, normTitle, pageForCard, pullCaseStudies, videoOf } from "./pull-case-studies.mjs";
import { filterPills, migrateSlugs, nextTags, serviceGroups, themeOf } from "./pull-tags.mjs";
import { findPages } from "./figma-pages.mjs";

const FILE = "jflBE0QjXmZldgiO0i8i8t";
/** Pages whose card blocks are read (their page components, found by address: see figma-pages.mjs) */
const CARD_PAGES = ["/about-us/", "/work/", "/work/tax-traders/", "/contact/"];
/** Card blocks: Figma layer name → the data file whose entries its cards show, and the entry field that matches the card title */
const BLOCKS = {
  "Staff Grid": { file: "leadership", match: "name" },
  "Image Grid": { file: "work", match: "title" },
  "Work Feature": { file: "work", match: "title" },
  "Related": { file: "work", match: "title" },
  "Offices": { file: "offices", match: "city" },
};
const DATA = "src/data";
const TEAM_IMG = "public/assets/img/team";
const PHOTO_SIZE = 448;
/** Team Section photos: their own folder (pullWiderTeam removes any photo in TEAM_IMG that isn't a Wider Team person) */
const CONTACT_IMG = "public/assets/img/contact";
/** 384 square: 2x Figma's 192 Desktop slot */
const TEAM_SECTION_PHOTO = 384;
const WORK_IMG = "public/assets/img/work";
/** New Image Grid card images: 800 wide, as the other grid cards (2x the slot, rounded up) */
const CARD_WIDTH = 800;

const token = process.env.FIGMA_TOKEN;
if (!token) { console.error("FIGMA_TOKEN is not set."); process.exit(1); }

async function api(path) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`https://api.figma.com/v1${path}`, { headers: { "X-Figma-Token": token } });
    if (res.ok) return res.json();
    if ((res.status === 429 || res.status >= 500) && attempt < 5) { await new Promise(r => setTimeout(r, 2000 * attempt)); continue; }
    throw new Error(`Figma API ${res.status} for ${path}: ${await res.text()}`);
  }
}

/* `--dry-run`: everything is read and checked, nothing is written. Every
   write goes through io, which then only lists what would change. */
const DRY = process.argv.includes("--dry-run");
const io = {
  dry: DRY,
  writeFile: (path, data) => (DRY ? undefined : writeFile(path, data)),
  rm: path => (DRY ? undefined : rm(path)),
  mkdir: path => (DRY ? undefined : mkdir(path, { recursive: true })),
};

/* What this run has written (or, in a dry run, would have): later parts read it,
   so a dry run checks the case studies against the new tags too. */
const written = new Map();
const readJson = async name => written.has(name) ? structuredClone(written.get(name)) : JSON.parse(await readFile(join(DATA, `${name}.json`), "utf8"));
const changed = [];
async function writeJson(name, value) {
  written.set(name, structuredClone(value));
  const path = join(DATA, `${name}.json`);
  let before = null;
  try { before = JSON.parse(await readFile(path, "utf8")); } catch { /* new file */ }
  if (JSON.stringify(before) === JSON.stringify(value)) return;
  await io.writeFile(path, JSON.stringify(value, null, 2) + "\n");
  changed.push(path);
}

/* The page components (never their 640 / 320 preview instances), by address, read once */
let pagesFound;
async function pageIds() {
  if (!pagesFound) {
    pagesFound = await findPages(api, FILE);
    pagesFound.warnings.forEach(w => console.warn(`! ${w}`));
    const relevant = pagesFound.errors.filter(e => CARD_PAGES.some(a => e.includes(` ${a} `) || e.includes(` ${a}.`)));
    if (relevant.length) throw new Error(relevant.join("\n"));
  }
  return Object.fromEntries(CARD_PAGES.map(a => {
    const page = pagesFound.pages[a];
    if (!page) throw new Error(`Figma has no page component named ${a}.`);
    return [a, page.id];
  }));
}

/* ---------- Figma tree helpers ---------- */
const visible = n => n.visible !== false;
/** The first visible descendant named `name` (not going into hidden layers) */
function find(n, name) {
  for (const c of n.children ?? []) {
    if (!visible(c)) continue;
    if (c.name === name) return c;
    const deeper = find(c, name);
    if (deeper) return deeper;
  }
  return null;
}
/** Visible instances with the given name, anywhere inside n */
function findAll(n, test, out = []) {
  for (const c of n.children ?? []) {
    if (!visible(c)) continue;
    if (test(c)) out.push(c);
    else findAll(c, test, out);
  }
  return out;
}
const prop = (n, name) => {
  const entry = Object.entries(n.componentProperties ?? {}).find(([k]) => k.split("#")[0] === name);
  return entry?.[1].value;
};
/** A subtitle that is or contains Figma's placeholder "Subtitle" (Tax Traders' reads "…next chapterSubtitle") */
const placeholderSubtitle = t => /subtitle/i.test(t);
/** The text of the first visible text layer named `name` */
const findText = (n, name) => findAll(n, c => c.type === "TEXT" && c.name === name)[0]?.characters?.trim() ?? "";
/** The first visible layer with a visible image fill */
function findImageShape(n) {
  for (const c of n.children ?? []) {
    if (!visible(c)) continue;
    if ((c.fills ?? []).some(f => f.type === "IMAGE" && f.visible !== false)) return c;
    const deeper = findImageShape(c);
    if (deeper) return deeper;
  }
  return null;
}
/** Reading order: top to bottom, then left to right */
const byPosition = (a, b) => {
  const pa = a.absoluteBoundingBox ?? { x: 0, y: 0 }, pb = b.absoluteBoundingBox ?? { x: 0, y: 0 };
  return Math.round(pa.y) - Math.round(pb.y) || Math.round(pa.x) - Math.round(pb.x);
};
/** A card: an instance with Location and Tags settings (Figma "Image and Text") */
const isCard = n => n.type === "INSTANCE" && prop(n, "Location") !== undefined && prop(n, "Tags") !== undefined;
const slugify = s => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* ---------- Wider Team ---------- */
async function pullWiderTeam() {
  const about = (await pageIds())["/about-us/"];
  const res = await api(`/files/${FILE}/nodes?ids=${encodeURIComponent(about)}`);
  // By main component (component set name, else component name), never the layer name
  const { components = {}, componentSets = {} } = res.nodes[about];
  const mainName = n => { const c = components[n.componentId]; return c ? (componentSets[c.componentSetId]?.name ?? c.name) : undefined; };
  const blocks = findAll(res.nodes[about].document, n => n.type === "INSTANCE" && n.visible !== false && mainName(n) === "Wider Team");
  if (blocks.length !== 1) throw new Error(`/about-us/ has ${blocks.length} visible Wider Team blocks in Figma; expected 1.`);
  const root = blocks[0];
  const rows = findAll(root, n => n.name === ".Team Member");
  const fills = (await api(`/files/${FILE}/images`)).meta.images;
  const people = [];
  const photos = [];
  for (const row of rows) {
    const name = find(row, "Name")?.characters?.trim();
    const role = find(row, "Role")?.characters?.trim();
    const location = find(row, "Location")?.characters?.trim();
    const bio = String(prop(row, "Bio") ?? "").trim();
    if (!name || !role || !location) throw new Error(`Wider Team row ${row.id} is missing its name, role or location.`);
    if (!["NZ", "AUS", "SG"].includes(location)) throw new Error(`${name}: location "${location}" is not NZ, AUS or SG.`);
    // The photo sits in the hidden "Expanded Content" (Open=false), so search hidden layers too
    const image = (function any(n) { if (n.name === "Image") return n; for (const c of n.children ?? []) { const r = any(c); if (r) return r; } return null; })(row);
    const fill = image?.fills?.find(f => f.type === "IMAGE" && f.visible !== false);
    const ref = fill?.imageRef;
    // The photo is centre-cropped to a square, which is what Figma draws for an untransformed FILL
    if (fill && (fill.scaleMode !== "FILL" || fill.imageTransform)) throw new Error(`${name}: the photo is positioned or cropped in Figma (scaleMode ${fill.scaleMode}${fill.imageTransform ? ", transformed" : ""}); the script only does a centre crop. Reset it in Figma, or extend the script.`);
    const slug = slugify(name);
    const person = { name, role, location };
    if (ref) {
      if (!fills[ref]) throw new Error(`${name}: Figma returned no URL for the photo.`);
      person.image = { src: `/assets/img/team/${slug}.webp` };
      photos.push({ slug, url: fills[ref] });
    } else console.warn(`! ${name}: no photo in Figma; the row shows the grey placeholder.`);
    if (bio) person.bio = bio;
    people.push(person);
  }
  const dupes = people.map(p => slugify(p.name)).filter((s, i, a) => a.indexOf(s) !== i);
  if (dupes.length) throw new Error(`Two Wider Team people share a name: ${dupes.join(", ")}`);

  await io.mkdir(TEAM_IMG);
  const before = new Set((await readdir(TEAM_IMG).catch(() => [])).filter(f => f.endsWith(".webp")));
  for (let i = 0; i < photos.length; i += 6) {
    await Promise.all(photos.slice(i, i + 6).map(async ({ slug, url }) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Photo download failed (${res.status}) for ${slug}.`);
      const out = await sharp(Buffer.from(await res.arrayBuffer()))
        .resize(PHOTO_SIZE, PHOTO_SIZE, { fit: "cover", position: "centre" })
        .webp({ quality: 80 })
        .toBuffer();
      const path = join(TEAM_IMG, `${slug}.webp`);
      let old = null;
      try { old = await readFile(path); } catch { /* new photo */ }
      if (!old || !old.equals(out)) { await io.writeFile(path, out); changed.push(path); }
      before.delete(`${slug}.webp`);
    }));
  }
  // Photos of people no longer in Figma
  for (const stale of before) { await io.rm(join(TEAM_IMG, stale)); changed.push(join(TEAM_IMG, stale)); }
  await writeJson("wider-team", people);
  console.log(`Wider Team: ${people.length} people, ${photos.length} photos.`);
}

/* ---------- Team Section ("Who you'll hear from") ---------- */
/** "Location=NZ, Responsive=Desktop" → { Location: "NZ", Responsive: "Desktop" } */
const variantProps = name => Object.fromEntries(String(name).split(",").map(p => p.split("=").map(s => s.trim())).filter(p => p.length === 2));
const hasText = n => n.type === "TEXT" ? visible(n) && !!n.characters?.trim() : visible(n) && (n.children ?? []).some(hasText);
const texts = n => findAll(n, c => c.type === "TEXT").filter(t => t.characters?.trim());
/* Text layers that show (hidden layers and their children skipped) */
const shownTexts = n => !visible(n) ? [] : n.type === "TEXT" ? (n.characters?.trim() ? [n] : []) : (n.children ?? []).flatMap(shownTexts);
const hasDot = n => (n.children ?? []).some(c => visible(c) && (c.type === "ELLIPSE" || hasDot(c)));

/* One Team Section variant, read by position and role, never by layer name:
   the row of tabs is the child whose children are each a tab with text, the
   selected tab is the one with a visible dot, the card is the child with the
   photo, and its text layers in reading order are the name, then the role. */
function readTeamVariant(v) {
  const kids = (v.children ?? []).filter(visible);
  const card = kids.find(k => findImageShape(k));
  const tabRow = kids.find(k => k !== card && (k.children ?? []).filter(visible).length > 1 && (k.children ?? []).filter(visible).every(hasText));
  if (!card || !tabRow) throw new Error(`Team Section ${v.name} (${v.id}): no ${card ? "row of location tabs" : "card with a photo"}.`);
  const tabs = tabRow.children.filter(visible).map(t => ({ label: texts(t).map(x => x.characters.trim()).join(" "), selected: hasDot(t) }));
  const selected = tabs.filter(t => t.selected);
  if (selected.length !== 1) throw new Error(`Team Section ${v.name} (${v.id}): ${selected.length} selected tabs; expected 1.`);
  const lines = shownTexts(card).sort(byPosition);
  // Exactly a name and a role: a third line (an email, say) has nowhere to go in team.json, so it stops the pull
  if (lines.length !== 2) throw new Error(`Team Section ${v.name} (${v.id}): the card shows ${lines.length} text layer(s); expected 2 (name, role).`);
  const shape = findImageShape(card);
  const fill = shape.fills.find(f => f.type === "IMAGE" && f.visible !== false);
  return {
    tabs: tabs.map(t => t.label),
    label: selected[0].label,
    name: lines[0].characters.trim(),
    role: lines[1].characters.split(/\r\n|\r|\n|\u2028/).map(s => s.trim()).filter(Boolean),
    shape, fill,
  };
}

/* The Team Section's variants (Location × Responsive), found from the Contact
   page's own Team Section instance (by main component, never a node id or
   layer name). Every location has its person and photo in each breakpoint;
   they must agree. → src/data/team.json and public/assets/img/contact/<slug>.webp
   (384 square: 2x the 192 Desktop slot). Nothing is written unless every
   location reads cleanly. */
async function pullTeamSection() {
  const contact = (await pageIds())["/contact/"];
  const page = await api(`/files/${FILE}/nodes?ids=${encodeURIComponent(contact)}`);
  const { components = {}, componentSets = {} } = page.nodes[contact];
  const setOf = n => components[n.componentId]?.componentSetId;
  const instances = findAll(page.nodes[contact].document, n => n.type === "INSTANCE" && componentSets[setOf(n)]?.name === "Team Section");
  const setIds = [...new Set(instances.map(setOf))];
  if (setIds.length !== 1) throw new Error(`/contact/ has ${setIds.length} Team Section component sets in use in Figma; expected 1.`);
  const setRes = await api(`/files/${FILE}/nodes?ids=${encodeURIComponent(setIds[0])}`);
  const set = setRes.nodes[setIds[0]]?.document;
  if (!set || set.type !== "COMPONENT_SET") throw new Error(`The Team Section component set ${setIds[0]} could not be read.`);

  const byLocation = new Map();
  for (const v of set.children ?? []) {
    const { Location, Responsive } = variantProps(v.name);
    if (!Location || !Responsive) throw new Error(`Team Section variant "${v.name}" (${v.id}) has no Location or Responsive property.`);
    if (!byLocation.has(Location)) byLocation.set(Location, {});
    byLocation.get(Location)[Responsive] = readTeamVariant(v);
  }
  let tabOrder = null;
  const people = [];
  for (const [id, modes] of byLocation) {
    const missing = ["Desktop", "Tablet", "Mobile"].filter(m => !modes[m]);
    if (missing.length) throw new Error(`Team Section Location=${id} has no ${missing.join(", ")} variant.`);
    const d = modes.Desktop;
    for (const m of ["Tablet", "Mobile"]) {
      const o = modes[m];
      const diffs = [["name", d.name, o.name], ["role", d.role.join(" / "), o.role.join(" / ")], ["tab", d.label, o.label], ["photo", d.fill?.imageRef, o.fill?.imageRef], ["tab order", d.tabs.join(", "), o.tabs.join(", ")]]
        .filter(([, a, b]) => a !== b);
      if (diffs.length) throw new Error(`Team Section Location=${id}: ${m} differs from Desktop (${diffs.map(([k, a, b]) => `${k} "${a}" vs "${b}"`).join("; ")}).`);
    }
    if (tabOrder && tabOrder.join("|") !== d.tabs.join("|")) throw new Error(`Team Section Location=${id}: tabs ${d.tabs.join(", ")} differ from ${tabOrder.join(", ")}.`);
    tabOrder = d.tabs;
    people.push({ id, ...d });
  }
  // In the order of the tabs, one location per tab
  const ordered = tabOrder.map(label => {
    const p = people.filter(x => x.label === label);
    if (p.length !== 1) throw new Error(`Team Section: tab "${label}" is selected in ${p.length} locations; expected 1.`);
    return p[0];
  });
  if (ordered.length !== people.length) throw new Error(`Team Section: ${people.length} locations but ${ordered.length} tabs.`);
  const slugs = ordered.map(p => slugify(p.name));
  if (new Set(slugs).size !== slugs.length) throw new Error(`Team Section: two locations show the same person (${slugs.join(", ")}).`);

  /* Photos, made in memory first: an untransformed FILL (what Figma draws
     centre-cropped in the square slot) is downloaded and centre-cropped;
     anything else is exported as Figma draws it. */
  const urls = (await api(`/files/${FILE}/images`)).meta.images ?? {};
  const staged = [];
  for (const [i, p] of ordered.entries()) {
    if (!p.fill) throw new Error(`Team Section Location=${p.id}: no photo.`);
    let input;
    if (p.fill.scaleMode === "FILL" && !p.fill.imageTransform) {
      const url = urls[p.fill.imageRef];
      if (!url) throw new Error(`Team Section Location=${p.id}: Figma returned no URL for the photo.`);
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Team Section Location=${p.id}: photo download failed (${res.status}).`);
      input = Buffer.from(await res.arrayBuffer());
    } else {
      const box = p.shape.absoluteBoundingBox ?? { width: TEAM_SECTION_PHOTO / 2 };
      const render = await api(`/images/${FILE}?ids=${encodeURIComponent(p.shape.id)}&format=png&scale=${(TEAM_SECTION_PHOTO / box.width).toFixed(2)}`);
      const url = render.images?.[p.shape.id];
      if (!url) throw new Error(`Team Section Location=${p.id}: Figma could not export the photo.`);
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Team Section Location=${p.id}: exported photo download failed (${res.status}).`);
      input = Buffer.from(await res.arrayBuffer());
      console.warn(`! Team Section Location=${p.id}: the photo is ${p.fill.scaleMode}${p.fill.imageTransform ? ", positioned" : ""} in Figma, so exported as Figma draws it.`);
    }
    const out = await sharp(input).rotate().resize(TEAM_SECTION_PHOTO, TEAM_SECTION_PHOTO, { fit: "cover", position: "centre" }).webp({ quality: 80 }).toBuffer();
    staged.push({ file: `${slugs[i]}.webp`, out });
  }

  await io.mkdir(CONTACT_IMG);
  const before = new Set((await readdir(CONTACT_IMG).catch(() => [])).filter(f => f.endsWith(".webp")));
  for (const { file, out } of staged) {
    const path = join(CONTACT_IMG, file);
    let old = null;
    try { old = await readFile(path); } catch { /* new photo */ }
    if (!old || !old.equals(out)) { await io.writeFile(path, out); changed.push(path); }
    before.delete(file);
  }
  // Photos of people no longer in the Team Section (only this folder)
  for (const stale of before) { await io.rm(join(CONTACT_IMG, stale)); changed.push(join(CONTACT_IMG, stale)); }
  await writeJson("team", ordered.map((p, i) => ({
    id: p.id, label: p.label, name: p.name, role: p.role,
    image: { src: `/assets/img/contact/${slugs[i]}.webp`, alt: p.name },
  })));
  console.log(`Team Section: ${ordered.length} locations (${ordered.map(p => `${p.id} ${p.name}`).join(", ")}), ${staged.length} photos, ${byLocation.size * 3} variants read.`);
}

/* ---------- Tags (the Filter on /work/) ---------- */
async function pullTags() {
  await pageIds();
  const work = pagesFound.pages["/work/"], services = pagesFound.pages["/services/"];
  if (!work || !services) throw new Error("Tags: Figma needs the /work/ and /services/ page components.");
  const res = await api(`/files/${FILE}/nodes?ids=${encodeURIComponent(`${work.id},${services.id}`)}`);
  const components = { ...res.nodes[work.id].components, ...res.nodes[services.id].components };
  const sets = { ...res.nodes[work.id].componentSets, ...res.nodes[services.id].componentSets };
  const mainName = n => { const c = components[n.componentId]; return (c?.componentSetId && sets[c.componentSetId]?.name) || c?.name; };
  const filters = findAll(res.nodes[work.id].document, n => n.type === "INSTANCE" && mainName(n) === "Filter");
  if (filters.length !== 1) throw new Error(`Tags: /work/ shows ${filters.length} Filter instances; expected 1.`);
  const sections = findAll(res.nodes[services.id].document, n => n.type === "INSTANCE" && mainName(n) === "Service Section");
  const groups = (await readJson("services")).map(s => s.id);
  const pills = filterPills(filters[0], components);
  const previous = await readJson("tags");
  const { tags, redirects, renamed } = nextTags(previous, pills, serviceGroups(sections, components, groups), await readJson("tag-redirects"));
  await writeJson("tags", tags);
  await writeJson("tag-redirects", redirects);
  // Every stored slug follows a rename (projects' other tags are kept for the Work filter)
  if (renamed.length || redirects.length) {
    const w = await readJson("work");
    for (const e of [...w.featured, ...w.projects]) if (e.tags) e.tags = migrateSlugs(e.tags, redirects);
    await writeJson("work", w);
    for (const f of (await readdir(join(DATA, "case-studies"))).filter(f => f.endsWith(".json"))) {
      const name = `case-studies/${f.replace(/\.json$/, "")}`;
      const study = await readJson(name);
      if (study.tags) study.tags = migrateSlugs(study.tags, redirects);
      for (const b of study.blocks ?? []) if (b.tags) b.tags = migrateSlugs(b.tags, redirects);
      await writeJson(name, study);
    }
  }
  console.log(`Tags: ${tags.map(t => `${t.label} (${t.group})`).join(", ")} from the Filter ${filters[0].id}${renamed.length ? `; renamed ${renamed.map(r => `${r.from} → ${r.to}`).join(", ")}` : ""}.`);
}

/* ---------- Page themes (each page component's Tokens mode) ---------- */
async function pullThemes() {
  await pageIds();
  const { meta } = await api(`/files/${FILE}/variables/local`);
  const themes = {}, missing = [];
  for (const [address, page] of Object.entries(pagesFound.pages).sort(([a], [b]) => a.localeCompare(b))) {
    const theme = themeOf(page.modes, meta.variableCollections);
    if (theme) themes[address] = theme; else missing.push(`${address} (${page.id})`);
  }
  // No fallback: a page Figma gives no Light or Dark mode stops the pull
  if (missing.length) throw new Error(`Themes: no Light or Dark Tokens mode set on ${missing.join(", ")}.`);
  await writeJson("page-themes", themes);
  const count = t => Object.values(themes).filter(x => x === t).length;
  console.log(`Themes: ${Object.keys(themes).length} pages (${count("dark")} dark, ${count("light")} light).`);
}

/* ---------- Card location and tags ---------- */
async function pullCards() {
  const tags = await readJson("tags");
  const slugOf = Object.fromEntries(tags.map(t => [t.label.toLowerCase(), t.slug]));
  const order = tags.map(t => t.slug);
  const files = { work: await readJson("work"), leadership: await readJson("leadership"), offices: await readJson("offices") };
  const entries = {
    work: [...files.work.featured, ...files.work.projects],
    leadership: files.leadership,
    offices: files.offices.offices,
  };
  /** Per data entry: the location Figma shows (if any card shows one) and the tags it shows */
  const seen = new Map();
  const display = Object.fromEntries(Object.keys(BLOCKS).map(b => [b, { location: false, tags: false }]));

  /* Case study pages by title (pullCaseStudies has written them by now), for
     new Work cards: a card is only added when a page has its title. */
  const pages = new Map();
  for (const f of (await readdir(join(DATA, "case-studies"))).filter(f => f.endsWith(".json"))) {
    const study = JSON.parse(await readFile(join(DATA, "case-studies", f), "utf8"));
    pages.set(normTitle(study.title), f.replace(/\.json$/, ""));
  }
  /** New cards: entry, the Figma card (for its image) */
  const added = [];
  /** Work card subtitles changed from Figma, for the report */
  const subtitles = [];

  const PAGES = await pageIds();
  const ids = Object.values(PAGES).join(",");
  const res = await api(`/files/${FILE}/nodes?ids=${encodeURIComponent(ids)}`);
  for (const [address, id] of Object.entries(PAGES)) {
    const frame = res.nodes[id]?.document;
    if (!frame) throw new Error(`Figma page component ${id} (${address}) could not be read.`);
    const blocks = findAll(frame, n => n.type === "INSTANCE" && n.name in BLOCKS);
    for (const block of blocks) {
      const { file, match } = BLOCKS[block.name];
      // In Figma's reading order (layer order isn't), so a new card goes after the one before it
      const cards = findAll(block, isCard).sort(byPosition);
      let previous = null;
      for (const card of cards) {
        const title = find(card, "Primary")?.characters?.trim();
        if (!title) continue;
        // Placeholder cells (title "Title") aren't content
        if (title === "Title") continue;
        /* More work (Related) cards match a case study page as the case study
           pull does (pageForCard: title rules and overrides), then its Work card */
        let entry = block.name === "Related"
          ? entries.work.filter(e => { const page = pageForCard(title, pages); return page && e.href === `/work/${page}/`; })
          : entries[file].filter(e => e[match] && normTitle(e[match]) === normTitle(title));
        if (!entry.length && address === "/work/" && block.name === "Image Grid") {
          /* A card the site doesn't have yet: added when a case study page has
             its title (so its link works), after the card before it in Figma */
          const subtitle = findText(card, "Secondary");
          const fresh = newWorkCard({ title, subtitle, pages });
          if (!fresh) throw new Error(`${address} ${block.name}: card "${title}" isn't in work.json, and no case study page has that title, so it can't be added (its link would be broken). Add a /work/<slug>/ frame titled "${title}" on the Case studies page, or fix the card title.`);
          if (!subtitle || placeholderSubtitle(subtitle)) throw new Error(`${address} ${block.name}: new card "${title}" has no subtitle in Figma${subtitle ? ` (it reads "${subtitle}")` : ""}.`);
          const clash = entries.work.find(e => e.slug === fresh.slug || e.href === fresh.href);
          if (clash) throw new Error(`${address} ${block.name}: new card "${title}" would be a second card for /work/${fresh.slug}/ ("${clash.title}" in work.json already has that ${clash.slug === fresh.slug ? "slug" : "link"}). Renamed card? Make the titles match in Figma and work.json.`);
          const list = files.work.projects;
          list.splice(previous && list.includes(previous) ? list.indexOf(previous) + 1 : 0, 0, fresh);
          entries.work.push(fresh);
          added.push({ entry: fresh, card });
          entry = [fresh];
        }
        if (!entry.length) throw new Error(`${address} ${block.name}: card "${title}" matches nothing in ${file}.json.${file === "work" ? " New cards are only added in the Work page's Image Grid." : ""}`);
        previous = (block.name === "Image Grid" && entry.find(e => files.work.projects.includes(e))) || entry[0];
        const loc = prop(card, "Location") ? find(card, "Location")?.characters?.trim() : null;
        const tagNode = prop(card, "Tags") ? find(card, ".Tags") : null;
        const labels = tagNode ? findAll(tagNode, n => n.type === "TEXT").map(n => n.characters.trim()).filter(Boolean) : [];
        if (loc) display[block.name].location = true;
        if (labels.length) display[block.name].tags = true;
        for (const e of entry) {
          const s = seen.get(e) ?? { location: null, tags: null, video: null, subtitle: null };
          if (loc && !s.location) s.location = loc;
          /* Subtitles come from the Work page's own cards (Work Feature and
             Image Grid); a placeholder or empty one keeps the current text */
          if (address === "/work/" && file === "work" && !s.subtitle) {
            const sub = findText(card, "Secondary");
            if (sub && !placeholderSubtitle(sub)) s.subtitle = sub;
            else console.warn(`! ${address} ${block.name} "${title}": subtitle ${sub ? `has the placeholder "Subtitle" ("${sub}")` : "is empty"} in Figma; the current one is kept.`);
          }
          const v = videoOf(card);
          if (v && typeof v === "object") console.warn(`! ${address} ${block.name} "${title}": Video URL "${v.bad}" is not a Framerate embed URL (https://framerate.tv/embed/<id>); left out.`);
          else if (v && file !== "work") console.warn(`! ${address} ${block.name} "${title}": has a Video URL, but ${file}.json cards don't show video; left out.`);
          /* Only the Work page's own cards set a project's video: a More work
             card's Video URL is that card's (kept with its case study page) */
          else if (v && !s.video && address === "/work/") s.video = v;
          if (labels.length && !s.tags) {
            s.tags = labels.map(l => {
              const slug = slugOf[l.toLowerCase()];
              if (!slug) throw new Error(`${address} ${block.name} "${title}": tag "${l}" is not in tags.json.`);
              return slug;
            });
          }
          seen.set(e, s);
        }
      }
    }
  }

  /* Work card videos, checked with Framerate (see framerateVideo): a missing
     or private one is left out; one that couldn't be checked stops the pull,
     so an unchecked video never reaches the site. */
  for (const [e, s] of seen) {
    if (!s.video) continue;
    const status = await framerateVideo(s.video);
    if (status.gone) { console.warn(`! work.json "${e.title}": Video URL ${s.video}: ${status.gone}; left out.`); s.video = null; }
    else if (status.unknown) throw new Error(`work.json "${e.title}": Video URL ${s.video} could not be checked with Framerate (${status.unknown}).`);
  }

  for (const { entry } of added) {
    if (!seen.get(entry)?.tags?.length) throw new Error(`/work/ Image Grid: new card "${entry.title}" shows no tags in Figma, so it would never appear in the Work filter. Turn on its tags in Figma.`);
  }

  for (const [file, list] of Object.entries(entries)) {
    for (const e of list) {
      const s = seen.get(e);
      if (s?.location) e.location = s.location;
      else delete e.location;
      if (file === "work") {
        if (s?.subtitle && e.subtitle !== s.subtitle) {
          subtitles.push(`${e.title}: "${e.subtitle}" → "${s.subtitle}"`);
          e.subtitle = s.subtitle;
        }
        if (s?.video) e.video = s.video;
        else delete e.video;
      }
      if (s?.tags) {
        if (!Array.isArray(e.tags)) {
          console.warn(`! ${file}.json "${e.name ?? e.city}": Figma shows tags, but this entry has no tags field; not written.`);
          continue;
        }
        /* Cards show the first 3 of a project's tags in tags.json order
           (resolveTags), so the order in the file can't pick them. Figma's card
           tags must be exactly those; add any that are missing, and fail when
           Figma shows a set the site can't (a later tag shown, an earlier one not). */
        const sorted = list => [...new Set(list)].sort((a, b) => order.indexOf(a) - order.indexOf(b));
        if (added.some(a => a.entry === e)) e.tags = sorted(s.tags);
        const merged = sorted([...e.tags, ...s.tags]);
        const shown = merged.slice(0, 3);
        const same = shown.length === s.tags.length && s.tags.every(t => shown.includes(t));
        if (!same) throw new Error(`${file}.json "${e.title ?? e.name}": Figma's card shows ${s.tags.join(", ")}, but the card shows the first 3 of the project's tags in tags.json order (${shown.join(", ")}). Fix the tags in Figma or in ${file}.json.`);
        if (merged.length !== e.tags.length) e.tags = [...e.tags, ...s.tags.filter(t => !e.tags.includes(t))];
      }
    }
  }
  // Last, so nothing above can fail after the images are written
  await addCardImages(added);
  await writeJson("work", files.work);
  await writeJson("leadership", files.leadership);
  await writeJson("offices", files.offices);
  await writeJson("card-display", display);
  console.log("Card display:", JSON.stringify(display));

  /* New cards go in the report (and so the pull request): their alt text is a
     fallback that someone should replace with a description of the image */
  if (added.length || subtitles.length) {
    const lines = [];
    if (subtitles.length) lines.push("", "### Work card subtitles", "", ...subtitles.map(t => `- ${t}`));
    if (added.length) lines.push("", "### New Work cards", "");
    for (const { entry: e } of added) lines.push(`- ${e.title} → \`${e.href}\` (image \`${e.image.src}\`, ${e.image.width}×${e.image.height}; tags ${e.tags.join(", ") || "none"}). Alt text is the card title: replace it with a description in work.json.`);
    const text = lines.join("\n") + "\n";
    console.log(text);
    // This run's case study report, if it wrote one (a cards-only run starts a new report)
    let report = "";
    if (caseStudiesRan && !io.dry) { // a dry run wrote no report, so the file on disk is an earlier run's
      report = await readFile("figma-pull-report.md", "utf8").catch(() => "");
      // Those pages have a Work card now
      const slugs = new Set(added.map(a => a.entry.slug));
      report = report.replace(/^- Pages with no Work card \(still built\): (.*)$/m, (_, list) => {
        const left = list.split(", ").filter(x => x !== "none" && !slugs.has(x));
        return `- Pages with no Work card (still built): ${left.join(", ") || "none"}`;
      });
    }
    await io.writeFile("figma-pull-report.md", report + text);
  }
}

/* New card images: the card's image fill, cover-cropped to the slot's shape
   at CARD_WIDTH. A fill that is cropped or positioned in Figma is exported as
   Figma draws it instead. Made in memory first, written only when all are ready. */
async function addCardImages(added) {
  if (!added.length) return;
  const urls = (await api(`/files/${FILE}/images`)).meta.images ?? {};
  const staged = [];
  for (const { entry, card } of added) {
    const shape = findImageShape(card);
    if (!shape) throw new Error(`/work/ Image Grid: new card "${entry.title}" has no image in Figma.`);
    const fill = shape.fills.find(f => f.type === "IMAGE" && f.visible !== false);
    const box = shape.absoluteBoundingBox ?? { width: 1, height: 1 };
    const width = CARD_WIDTH;
    const height = Math.round(CARD_WIDTH * box.height / box.width);
    let input;
    if (fill.scaleMode === "FILL" && !fill.imageTransform) {
      if (!urls[fill.imageRef]) throw new Error(`"${entry.title}": Figma returned no URL for the card image.`);
      const res = await fetch(urls[fill.imageRef]);
      if (!res.ok) throw new Error(`"${entry.title}": card image download failed (${res.status}).`);
      input = Buffer.from(await res.arrayBuffer());
    } else {
      const render = await api(`/images/${FILE}?ids=${encodeURIComponent(shape.id)}&format=png&scale=${(width / box.width).toFixed(2)}`);
      const url = render.images?.[shape.id];
      if (!url) throw new Error(`"${entry.title}": Figma could not export the card image.`);
      const res = await fetch(url);
      if (!res.ok) throw new Error(`"${entry.title}": exported card image download failed (${res.status}).`);
      input = Buffer.from(await res.arrayBuffer());
      console.warn(`! "${entry.title}": card image is cropped or positioned in Figma (${fill.scaleMode}), so exported as Figma draws it.`);
    }
    const out = await sharp(input).rotate().resize(width, height, { fit: "cover", position: "centre" }).webp({ quality: 80 }).toBuffer();
    staged.push({ entry, out, width, height });
  }
  await io.mkdir(WORK_IMG);
  for (const { entry, out, width, height } of staged) {
    const path = join("public", entry.image.src);
    let old = null;
    try { old = await readFile(path); } catch { /* new image */ }
    if (!old || !old.equals(out)) { await io.writeFile(path, out); changed.push(path); }
    entry.image.width = width;
    entry.image.height = height;
  }
}

// `--only=tags`, `--only=themes`, `--only=team`, `--only=team-section`, `--only=case-studies` or `--only=cards` runs one part (case studies and cards read the tags first).
// Case studies run before cards: both write work.json, and each reads it fresh.
const only = process.argv.find(a => a.startsWith("--only="))?.slice(7);
let caseStudiesRan = false;
// Tags first: the case study and card parts map Figma's tag labels with them
if (!only || ["tags", "case-studies", "cards"].includes(only)) await pullTags();
if (!only || only === "themes") await pullThemes();
if (!only || only === "team") await pullWiderTeam();
if (!only || only === "team-section") await pullTeamSection();
if (!only || only === "case-studies") { await pullCaseStudies({ api, file: FILE, readJson, writeJson, changed, io }); caseStudiesRan = true; }
if (!only || only === "cards") await pullCards();
const verb = DRY ? "Would change (dry run: nothing written)" : "Changed";
console.log(changed.length ? `${verb}:\n  ${changed.join("\n  ")}` : `No changes: the site already matches Figma.${DRY ? " (dry run)" : ""}`);
