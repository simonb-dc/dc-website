/* Pull card content from the DC-Website Figma file into the site's data files
   and images. Run with FIGMA_TOKEN set: `npm run pull:figma`. The "Pull content
   from Figma" GitHub Action runs this and opens a pull request with the result.

   What it reads (Figma is the source of truth for this content):
   - Wider Team on /about-us/ (node 1:1533): each visible ".Team Member"'s Name,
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

   - Case study pages: every frame named /work/<slug>/ on the Case studies page
     → src/data/case-studies/<slug>.json, their images and `href` on the
       matching work.json projects (see pull-case-studies.mjs, which also
       writes the per-page report to figma-pull-report.md).

   `--only=team`, `--only=case-studies` or `--only=cards` runs one part. Writes a data file only when its content changes. Fails on a tag label that
   isn't in tags.json, or a card that matches no entry. */
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { framerateVideo, pullCaseStudies, videoOf } from "./pull-case-studies.mjs";

const FILE = "jflBE0QjXmZldgiO0i8i8t";
const WIDER_TEAM = "1:1533";
/** Page frames that hold the card blocks */
const PAGES = { "/about-us/": "1:1520", "/work/": "1:1681", "/work/tax-traders/": "1:1704", "/contact/": "1:1929" };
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

const readJson = async name => JSON.parse(await readFile(join(DATA, `${name}.json`), "utf8"));
const changed = [];
async function writeJson(name, value) {
  const path = join(DATA, `${name}.json`);
  let before = null;
  try { before = JSON.parse(await readFile(path, "utf8")); } catch { /* new file */ }
  if (JSON.stringify(before) === JSON.stringify(value)) return;
  await writeFile(path, JSON.stringify(value, null, 2) + "\n");
  changed.push(path);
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
/** A card: an instance with Location and Tags settings (Figma "Image and Text") */
const isCard = n => n.type === "INSTANCE" && prop(n, "Location") !== undefined && prop(n, "Tags") !== undefined;
const slugify = s => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* ---------- Wider Team ---------- */
async function pullWiderTeam() {
  const res = await api(`/files/${FILE}/nodes?ids=${encodeURIComponent(WIDER_TEAM)}`);
  const root = res.nodes[WIDER_TEAM].document;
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

  await mkdir(TEAM_IMG, { recursive: true });
  const before = new Set((await readdir(TEAM_IMG)).filter(f => f.endsWith(".webp")));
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
      if (!old || !old.equals(out)) { await writeFile(path, out); changed.push(path); }
      before.delete(`${slug}.webp`);
    }));
  }
  // Photos of people no longer in Figma
  for (const stale of before) { await rm(join(TEAM_IMG, stale)); changed.push(join(TEAM_IMG, stale)); }
  await writeJson("wider-team", people);
  console.log(`Wider Team: ${people.length} people, ${photos.length} photos.`);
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

  const ids = Object.values(PAGES).join(",");
  const res = await api(`/files/${FILE}/nodes?ids=${encodeURIComponent(ids)}`);
  for (const [address, id] of Object.entries(PAGES)) {
    const frame = res.nodes[id]?.document;
    if (!frame) throw new Error(`Figma has no frame ${id} (${address}).`);
    const blocks = findAll(frame, n => n.type === "INSTANCE" && n.name in BLOCKS);
    for (const block of blocks) {
      const { file, match } = BLOCKS[block.name];
      for (const card of findAll(block, isCard)) {
        const title = find(card, "Primary")?.characters?.trim();
        if (!title) continue;
        // Placeholder cells (title "Title") aren't content
        if (title === "Title") continue;
        const entry = entries[file].filter(e => e[match]?.trim().toLowerCase() === title.toLowerCase());
        if (!entry.length) throw new Error(`${address} ${block.name}: card "${title}" matches nothing in ${file}.json.`);
        const loc = prop(card, "Location") ? find(card, "Location")?.characters?.trim() : null;
        const tagNode = prop(card, "Tags") ? find(card, ".Tags") : null;
        const labels = tagNode ? findAll(tagNode, n => n.type === "TEXT").map(n => n.characters.trim()).filter(Boolean) : [];
        if (loc) display[block.name].location = true;
        if (labels.length) display[block.name].tags = true;
        for (const e of entry) {
          const s = seen.get(e) ?? { location: null, tags: null, video: null };
          if (loc && !s.location) s.location = loc;
          const v = videoOf(card);
          if (v && typeof v === "object") console.warn(`! ${address} ${block.name} "${title}": Video URL "${v.bad}" is not a Framerate embed URL (https://framerate.tv/embed/<id>); left out.`);
          else if (v && file !== "work") console.warn(`! ${address} ${block.name} "${title}": has a Video URL, but ${file}.json cards don't show video; left out.`);
          else if (v && !s.video) s.video = v;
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

  for (const [file, list] of Object.entries(entries)) {
    for (const e of list) {
      const s = seen.get(e);
      if (s?.location) e.location = s.location;
      else delete e.location;
      if (file === "work") {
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
        const merged = sorted([...e.tags, ...s.tags]);
        const shown = merged.slice(0, 3);
        const same = shown.length === s.tags.length && s.tags.every(t => shown.includes(t));
        if (!same) throw new Error(`${file}.json "${e.title ?? e.name}": Figma's card shows ${s.tags.join(", ")}, but the card shows the first 3 of the project's tags in tags.json order (${shown.join(", ")}). Fix the tags in Figma or in ${file}.json.`);
        if (merged.length !== e.tags.length) e.tags = [...e.tags, ...s.tags.filter(t => !e.tags.includes(t))];
      }
    }
  }
  await writeJson("work", files.work);
  await writeJson("leadership", files.leadership);
  await writeJson("offices", files.offices);
  await writeJson("card-display", display);
  console.log("Card display:", JSON.stringify(display));
}

// `--only=team`, `--only=case-studies` or `--only=cards` runs one part.
// Case studies run before cards: both write work.json, and each reads it fresh.
const only = process.argv.find(a => a.startsWith("--only="))?.slice(7);
if (!only || only === "team") await pullWiderTeam();
if (!only || only === "case-studies") await pullCaseStudies({ api, file: FILE, readJson, writeJson, changed });
if (!only || only === "cards") await pullCards();
console.log(changed.length ? `Changed:\n  ${changed.join("\n  ")}` : "No changes: the site already matches Figma.");
