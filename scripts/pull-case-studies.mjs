/* Case study pages, pulled from the DC-Website Figma file (part of
   `npm run pull:figma`; run alone with `--only=case-studies`).

   Source: every page component named /work/<slug>/ on the "Case studies"
   page (also inside sections; the 640 and 320 instances beside each are
   previews and are never read: see figma-pages.mjs). Each page is a stack
   of component instances: Nav, Text Lockup, Case Study Image / Single and
   / Double, Quote, Grid 1x2 (with Text Column and Related in its slots),
   Contact, Footer.

   - Blocks are identified by their main component (the component set's name,
     or the component's), never by the instance's layer name: layer names vary
     from page to page (renamed Quotes, Lockup lines named after their text).
   - Text is identified by its place in the component: an instance's layer id
     ends with the id of the layer it copies in the main component, and that
     layer's own name ("Title", "Text", "Attribution"…) says what it is.
     Repeated items (lines, paragraphs, cards, tags) go in reading order.
   - Images: each image's original upload, as WebP up to 2560px wide, in
     public/assets/img/case-studies/<slug>/.

   - "More work" (Related, in a Grid 1x2): its two Image and Text cards are
     project cards, read like Work cards: each card's title is matched to a
     case study page with the Work page's title rules and overrides
     (pageForCard), and stored as { page, video? } (the card's own Video URL).
     No image is exported: the page draws the linked page's Work card.
   - Grid 1x2: a hidden slot (Figma's Column 1 hidden) is `hidden` on the block.

   → src/data/case-studies/<slug>.json, and `href` on the matching work.json
     projects (a card links to the page with the same title).

   Read, then check, then write: every frame is read and checked first; nothing
   is written until the More work rules have run.

   Content rules, reported per page. A failing page is not written (its
   previous file, if any, is kept); the other pages still are:
   - fails: placeholder text (lorem, ipsum, ipusm, dolor; or a whole text that
     is "Title", "Subtitle", "Video unavailable" or "Source pending"), the
     same address on two page components, a block the site has no component for,
     a Video URL that couldn't be checked with Framerate (no answer, or an
     unexpected one), so an unchecked video never reaches the site; a More
     work card that matches no page, links to its own page, or links to the
     same page as the other card (relatedCards).
   - stops the whole pull (nothing written): the pages' first More work cards
     don't form one loop through every case study page (relatedLoop). The loop
     is printed in figma-pull-report.md.
   - warns: an image under 1100px wide, an empty image slot (grey placeholder),
     a Video URL that isn't a Framerate embed (https://framerate.tv/embed/<id>;
     left out, so that image or card shows no video), a Video URL whose video
     Framerate reports missing or private (left out: otherwise Framerate's own
     error message would play on the page; see framerateVideo),
     a link inside running text (shown as plain text), a tag not in tags.json
     (left out, so it is never in the Work filter), a More work card whose
     Figma tags aren't the 3 its Work card shows, or whose page has no Work card.
   Fallbacks, reported: alt text is the caption title; the page title is
   "<title> — Dave Clark" and its description is the intro line. */
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { findPages } from "./figma-pages.mjs";

const PAGE_NAME = "Case studies";
const OUT_DIR = "src/data/case-studies";
const IMG_DIR = "public/assets/img/case-studies";
const MAX_WIDTH = 2560;
const MIN_WIDTH = 1100;
/** Work cards whose title isn't the page's title */
const CARD_OVERRIDES = { "Rest": "rest-superannuation", "QT Hotels - Reds": "reds" };
/** Page blocks that aren't content (the template draws them) */
const CHROME = new Set(["Nav", "Contact", "Footer", ".Mobile Menu", "Mobile Menu"]);
const PLACEHOLDER_WORDS = /\b(lorem|ipsum|ipusm|dolor)\b/i;
const PLACEHOLDER_TEXTS = ["title", "subtitle", "video unavailable", "source pending"];

/** A Framerate embed URL, normalised (lower-case host, no default port), its player options kept; null for anything else */
export const framerateUrl = value => {
  let u;
  try { u = new URL(value); } catch { return null; }
  return u.protocol === "https:" && u.host === "framerate.tv" && /^\/embed\/[A-Za-z0-9-]+\/?$/.test(u.pathname) && !u.username && !u.password && !u.hash ? u.href : null;
};
/** An instance's "Video URL" property: the URL, null for "none" or empty, or { bad } for anything else */
export const videoOf = n => {
  const entry = Object.entries(n.componentProperties ?? {}).find(([k]) => k.split("#")[0].trim() === "Video URL");
  const value = String(entry?.[1].value ?? "").trim();
  if (!value || value.toLowerCase() === "none") return null;
  return framerateUrl(value) ?? { bad: value };
};

/* Framerate's oEmbed endpoint, as its WordPress plugin uses it
   (framerate 1.0.0, includes/class-oembed.php:292-294, registered for watch
   URLs at :48). It answers 200 with the video's details, and 404
   {"error":"Video not found"} for a missing one (checked 2026-11-26). It
   applies an owner's domain allowlist by the Referer, so the plugin sends its
   site's address (:235-266); this sends this site's (`site` in astro.config.mjs).
   The embed page itself answers 200 even for a missing video, so this is the
   only way to know before the page shows Framerate's own error message. */
const OEMBED = "https://framerate.tv/api/oembed";
const SITE = new URL("/", (await import("../astro.config.mjs")).default.site).href;
const checked = new Map();
/** Check a Framerate embed URL with Framerate: { ok: true }, { gone: reason }
    (missing or private: leave the video out) or { unknown: reason } (no
    answer, or an unexpected one: don't publish on a guess). Cached per video. */
export function framerateVideo(url, { fetch: get = fetch } = {}) {
  const id = new URL(url).pathname.split("/")[2];
  if (!checked.has(id)) checked.set(id, (async () => {
    const watch = `https://framerate.tv/watch/${id}`;
    let last = "";
    for (let attempt = 1; attempt <= 3; attempt++) {
      let res;
      try {
        res = await get(`${OEMBED}?format=json&url=${encodeURIComponent(watch)}`, { headers: { Referer: SITE, Accept: "application/json" } });
      } catch (e) { last = `no answer (${e.message})`; }
      if (res) {
        const body = await res.json().catch(() => null);
        const why = body?.error ? `: ${body.error}` : "";
        if (res.ok && typeof body?.html === "string" && body.html.includes(`/embed/${id}`)) return { ok: true, title: body.title };
        if ([401, 403, 404, 410].includes(res.status)) return { gone: `Framerate answers ${res.status}${why} (missing, private or not allowed on this site)` };
        last = `Framerate answers ${res.status}${why}`;
        if (res.status < 500 && res.status !== 429) break;
      }
      if (attempt < 3) await new Promise(r => setTimeout(r, 1000 * attempt));
    }
    return { unknown: last || "unexpected answer" };
  })());
  return checked.get(id);
}

/** Titles compared without case, dash style, spacing or a closing full stop */
export const normTitle = s => s.normalize("NFKC").toLowerCase().replace(/[\u2010-\u2015\u2212-]/g, "-").replace(/\s*-\s*/g, " - ").replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim();

/** The case study page a Work card links to: its override, else the page with
    the card's title. `pages` maps normTitle(page title) → slug. Null when there
    is no such page. */
export const pageForCard = (title, pages) => {
  const slug = CARD_OVERRIDES[title] ?? pages.get(normTitle(title));
  return slug && [...pages.values()].includes(slug) ? slug : null;
};

/** A Work card Figma shows that work.json doesn't have yet. It is added only
    when a case study page has its title, so a new card's link can't break;
    null otherwise (the pull then stops). Its image is filled in by the caller. */
export function newWorkCard({ title, subtitle, pages }) {
  const slug = pageForCard(title, pages);
  if (!slug) return null;
  return { slug, title, subtitle, tags: [], image: { src: `/assets/img/work/${slug}.webp`, alt: title, width: 0, height: 0 }, href: `/work/${slug}/` };
}
/** A "More work" (Related) block's cards: each card's title matched to a case
    study page as Work cards are (pageForCard: title rules and overrides).
    `titles` are the cards in reading order, `from` the page they sit on.
    Returns the linked page slugs (null for no match) and the content-rule errors:
    a card that matches no page, links to its own page, or links to the same
    page as the other card. A block must hold two cards (the page draws two). */
export function relatedCards(from, titles, pages) {
  const links = titles.map(t => pageForCard(t ?? "", pages));
  const errors = [];
  if (titles.length !== 2) errors.push(`the More work block holds ${titles.length} cards, not 2`);
  titles.forEach((t, i) => {
    if (!links[i]) errors.push(`More work card "${t ?? ""}" matches no case study page`);
    else if (links[i] === from) errors.push(`More work card "${t}" links to its own page (/work/${from}/)`);
  });
  for (let i = 0; i < links.length; i++) {
    for (let j = i + 1; j < links.length; j++) {
      if (links[i] && links[i] === links[j] && links[i] !== from) errors.push(`both More work cards ("${titles[i]}", "${titles[j]}") link to /work/${links[i]}/`);
    }
  }
  return { links, errors };
}

/** The "More work" loop: `firsts` maps every case study page to the page its
    first More work card links to (null: none). Following the first cards from
    any page must visit every page once and come back to the start.
    Returns { loop: [start, …, start] } or { error }. Starts at the first slug
    alphabetically, so the printed loop is stable. */
export function relatedLoop(firsts) {
  const slugs = Object.keys(firsts).sort();
  if (!slugs.length) return { error: "no case study pages" };
  const start = slugs[0];
  const loop = [start];
  const seen = new Set([start]);
  let at = start;
  for (;;) {
    const next = firsts[at];
    if (!next) return { error: `/work/${at}/ has no first More work card linking to a case study page (after ${loop.join(" → ")})` };
    if (!(next in firsts)) return { error: `/work/${at}/'s first More work card links to /work/${next}/, which isn't a case study page` };
    loop.push(next);
    if (next === start) break;
    if (seen.has(next)) {
      const missed = slugs.filter(x => !seen.has(x));
      return { error: `the first cards go round a smaller loop, ${loop.slice(loop.indexOf(next)).join(" → ")}, that never returns to ${start}${missed.length ? ` or reaches ${missed.join(", ")}` : ""}` };
    }
    seen.add(next);
    at = next;
  }
  const missed = slugs.filter(x => !seen.has(x));
  if (missed.length) return { error: `the loop ${loop.join(" → ")} misses ${missed.join(", ")}` };
  return { loop };
}

const clean = s => (s ?? "").replace(/[\u2028\u2029]/g, "\n").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\r/g, "").trim();
const visible = n => n.visible !== false;
const lastId = id => id.split(";").pop();
/** Reading order: top to bottom, then left to right */
const byPosition = (a, b) => {
  const A = a.absoluteBoundingBox ?? { x: 0, y: 0 }, B = b.absoluteBoundingBox ?? { x: 0, y: 0 };
  return Math.abs(A.y - B.y) > 1 ? A.y - B.y : A.x - B.x;
};
function walkVisible(n, fn) {
  for (const c of n.children ?? []) {
    if (!visible(c)) continue;
    if (fn(c) === false) continue;
    walkVisible(c, fn);
  }
}

export async function pullCaseStudies({ api, file, readJson, writeJson, changed, io }) {
  const tags = await readJson("tags");
  const tagSlug = Object.fromEntries(tags.map(t => [t.label.toLowerCase(), t.slug]));
  const report = [];

  /* ---------- Find the pages ---------- */
  /* Each page is a COMPONENT named /work/<slug>/ at 1280; its 640 and 320
     instances are previews and never read (figma-pages.mjs). */
  const found = await findPages(api, file, { pageFilter: name => name.trim().toLowerCase() === PAGE_NAME.toLowerCase() });
  if (!Object.keys(found.pages).length && !found.errors.length) throw new Error(`The Figma file has no page named "${PAGE_NAME}", or it holds no page components.`);
  found.warnings.forEach(w => console.warn(`! ${w}`));
  const byAddress = new Map();
  for (const [address, page] of Object.entries(found.pages)) {
    if (!/^\/work\/[^/]+\/$/.test(address)) continue;
    if (page.width < 1280) { console.warn(`! ${address}: the page component is ${page.width} wide (under 1280); skipped.`); continue; }
    byAddress.set(address, [page.id]);
  }
  /* Two components with one address: that page is reported and not written */
  for (const e of found.errors) {
    const address = e.match(/named (\/work\/[^/]+\/) \(/)?.[1];
    if (address && /page components named/.test(e)) byAddress.set(address, (e.match(/\(([^)]+)\)/)?.[1] ?? "").split(", "));
    else throw new Error(e);
  }

  /* ---------- Read the frames and their main components ---------- */
  const unique = [...byAddress].filter(([, ids]) => ids.length === 1).map(([address, [id]]) => ({ address, id }));
  const docs = {};
  const components = {};
  const sets = {};
  for (let i = 0; i < unique.length; i += 4) {
    const ids = unique.slice(i, i + 4).map(f => f.id);
    const res = await api(`/files/${file}/nodes?ids=${encodeURIComponent(ids.join(","))}`);
    for (const id of ids) {
      const entry = res.nodes[id];
      if (!entry) continue;
      docs[id] = entry.document;
      Object.assign(components, entry.components ?? {});
      Object.assign(sets, entry.componentSets ?? {});
    }
  }
  /* Layer names in the main components, by layer id: what each instance layer is */
  const roleOf = {};
  const local = Object.keys(components).filter(id => !components[id].remote);
  for (let i = 0; i < local.length; i += 40) {
    const res = await api(`/files/${file}/nodes?ids=${encodeURIComponent(local.slice(i, i + 40).join(","))}`);
    for (const entry of Object.values(res.nodes)) {
      const note = n => { roleOf[lastId(n.id)] ??= n.name; (n.children ?? []).forEach(note); };
      if (entry) note(entry.document);
    }
  }
  for (const id of Object.keys(components).filter(id => components[id].remote)) {
    try {
      const meta = await api(`/components/${components[id].key}`);
      const res = await api(`/files/${meta.meta.file_key}/nodes?ids=${encodeURIComponent(meta.meta.node_id)}`);
      const note = n => { roleOf[lastId(n.id)] ??= n.name; (n.children ?? []).forEach(note); };
      for (const entry of Object.values(res.nodes)) if (entry) note(entry.document);
    } catch (e) {
      console.warn(`! Library component ${components[id].name} could not be read (${e.message}); its text is read by position.`);
    }
  }
  /** What a layer is in its main component ("Title", "Text"…); null for layers the instance added */
  const role = n => (n.id.includes(";") ? roleOf[lastId(n.id)] ?? null : null);
  /** The main component's name: the component set's, or the component's own */
  const kindOf = n => {
    const c = components[n.componentId];
    if (!c) return null;
    return (c.componentSetId && sets[c.componentSetId]?.name) || c.name;
  };
  const imageUrls = (await api(`/files/${file}/images`)).meta.images ?? {};

  /* ---------- Per page ---------- */
  const built = [];
  /** Pages read and checked, written only once the More work rules pass */
  const ready = [];
  const before = new Set((await readdir(OUT_DIR).catch(() => [])).filter(f => f.endsWith(".json")).map(f => f.replace(/\.json$/, "")));

  for (const [address, ids] of byAddress) {
    const slug = address.split("/")[2];
    const r = { address, slug, status: "", errors: [], warnings: [], fallbacks: [], videos: [], related: [] };
    report.push(r);
    try {
      if (ids.length > 1) { r.errors.push(`duplicate address: ${ids.length} page components are named ${address} (${ids.join(", ")})`); continue; }
      const frame = docs[ids[0]];
      if (!frame) { r.errors.push(`frame ${ids[0]} could not be read`); continue; }

      const texts = []; // every text the page renders, for the placeholder check
      const say = (where, s) => { const t = clean(s); if (t) texts.push({ where, text: t }); return t; };
      const textNode = n => n?.type === "TEXT" ? n : null;
      /** The first visible descendant whose role in its component is `name` (optionally of a type) */
      const find = (n, name, type) => {
        let hit = null;
        walkVisible(n, c => { if (hit) return false; if (role(c) === name && (!type || c.type === type)) { hit = c; return false; } });
        return hit;
      };
      /** The URL when the whole text is one link: on its base style, or one override covering every character */
      const wholeLink = n => {
        if (n.style?.hyperlink?.type === "URL") return n.style.hyperlink.url;
        const ids = n.characterStyleOverrides ?? [];
        const first = ids[0];
        if (!first || ids.length < (n.characters ?? "").length || ids.some(i => i !== first)) return null;
        const link = n.styleOverrideTable?.[first]?.hyperlink;
        return link?.type === "URL" ? link.url : null;
      };
      const linkCheck = (where, n) => {
        if (!n) return;
        const partial = Object.values(n.styleOverrideTable ?? {}).some(s => s.hyperlink);
        if (partial) r.warnings.push(`${where}: a link inside the text is shown as plain text`);
      };
      const videos = [];
      /** The instance's Video URL, if it is a Framerate embed, set on `target`
          (checked with Framerate below); anything else is reported and left out */
      const video = (n, where, target) => {
        const v = videoOf(n);
        if (!v) return;
        if (typeof v === "object") { r.warnings.push(`${where}: Video URL "${v.bad}" is not a Framerate embed URL (https://framerate.tv/embed/<id>); left out`); return; }
        target.video = v;
        videos.push({ where, url: v, target });
      };
      const images = [];
      /** An image slot: the first visible shape with an image fill, or an empty slot */
      const readImage = (slotNode, name, title, caption, ratioWidth) => {
        let shape = null;
        walkVisible(slotNode, c => { if (shape) return false; if ((c.fills ?? []).some(f => f.type === "IMAGE" && visible(f))) { shape = c; return false; } });
        if (slotNode.type !== "INSTANCE" && (slotNode.fills ?? []).some(f => f.type === "IMAGE" && visible(f))) shape = slotNode;
        const fill = shape?.fills.find(f => f.type === "IMAGE" && visible(f));
        let alt = title || caption || "";
        if (fill?.imageRef) {
          if (title) r.fallbacks.push(`alt text "${title}" (caption title) for ${name}`);
          else if (caption) r.fallbacks.push(`alt text "${caption}" (caption text; no caption title) for ${name}`);
          else { alt = ""; r.warnings.push(`${name}: no caption to use as alt text (alt left empty)`); }
          const job = { name, ref: fill.imageRef, shape, fill, src: `/assets/img/case-studies/${slug}/${name}.webp` };
          images.push(job);
          return { job, alt };
        }
        r.warnings.push(`${name}: the image slot is empty in Figma (grey placeholder)`);
        return { job: null, alt: "", ratioWidth };
      };
      const captioned = (container, name, ratio) => {
        const title = say(`${name} caption title`, textNode(find(container, "Title", "TEXT"))?.characters);
        const caption = say(`${name} caption`, textNode(find(container, "Text", "TEXT"))?.characters);
        const slot = (container.children ?? []).filter(visible).find(c => c.type === "INSTANCE" || (c.fills ?? []).some(f => f.type === "IMAGE")) ?? container;
        const { job, alt } = readImage(slot, name, title, caption);
        const image = { src: job ? job.src : "", alt, width: ratio[0], height: ratio[1] };
        if (title) image.title = title;
        if (caption) image.caption = caption;
        return { image, job, slot };
      };
      const tagsIn = (n, where) => {
        const out = [];
        walkVisible(n, c => {
          if (c.type !== "TEXT") return;
          const label = clean(c.characters);
          if (!label) return;
          texts.push({ where, text: label });
          const s = tagSlug[label.toLowerCase()];
          if (s) { if (!out.includes(s)) out.push(s); } else r.errors.push(`${where}: tag "${label}" is not in the Filter on /work/ (tags.json); the page is not written`);
        });
        return out;
      };
      const tagInstance = n => {
        let hit = null;
        walkVisible(n, c => { if (hit) return false; if (c.type === "INSTANCE" && /tags/i.test(kindOf(c) ?? "")) { hit = c; return false; } });
        return hit;
      };

      /* Blocks in order, going into Grid slots for their columns */
      const blocks = [];
      let lockup = null;
      const counters = { single: 0, double: 0 };
      const related = [];
      const stack = (frame.children ?? []).filter(visible).sort(byPosition);
      for (const b of stack) {
        if (b.type !== "INSTANCE") { r.errors.push(`a ${b.type.toLowerCase()} layer sits between the blocks (only components can be built)`); continue; }
        const kind = kindOf(b);
        if (CHROME.has(kind)) continue;
        if (kind === "Text Lockup") {
          const eyebrowNode = find(b, "Eyebrow", "TEXT");
          const tagsNode = tagInstance(b);
          const lines = [];
          walkVisible(b, c => {
            if (c === tagsNode) return false;
            if (c.type === "TEXT" && c !== eyebrowNode) { const t = say("Text Lockup", c.characters); if (t) lines.push(t); }
          });
          const block = { type: "text-lockup", lines };
          const eyebrow = say("Text Lockup eyebrow", eyebrowNode?.characters);
          if (eyebrow) block.eyebrow = eyebrow;
          const t = tagsNode ? tagsIn(tagsNode, "Text Lockup tags") : [];
          if (t.length) block.tags = t;
          blocks.push(block);
          lockup ??= block;
        } else if (kind === "Case Study Image / Single") {
          const n = ++counters.single;
          const { image, slot } = captioned(b, `single-${n}`, [16, 9]);
          const block = { type: "image-single", image };
          video(b, `single-${n}`, image);
          const bw = b.absoluteBoundingBox?.width ?? 0, sw = slot.absoluteBoundingBox?.width ?? bw;
          if (sw < bw - 1) block.inset = true;
          blocks.push(block);
        } else if (kind === "Case Study Image / Double") {
          const n = ++counters.double;
          const cols = (b.children ?? []).filter(visible).sort(byPosition);
          if (cols.length !== 2) { r.errors.push(`Case Study Image / Double ${n} has ${cols.length} columns, not 2`); continue; }
          const pair = cols.map((col, i) => captioned(col, `double-${n}-${"ab"[i]}`, [1, 1]).image);
          blocks.push({ type: "image-double", images: pair });
        } else if (kind === "Quote") {
          const q = find(b, "Quote", "TEXT");
          const a = find(b, "Attribution", "TEXT");
          const text = say("Quote", q?.characters);
          if (!text) { r.errors.push("the Quote has no text"); continue; }
          linkCheck("Quote", q);
          const block = { type: "quote", text };
          const attribution = say("Quote attribution", a?.characters);
          if (attribution) {
            block.attribution = attribution;
            const colour = n => JSON.stringify((n?.fills ?? []).find(f => f.type === "SOLID" && visible(f))?.color ?? null);
            block.tone = colour(a) === colour(q) ? "primary" : "secondary";
            const url = wholeLink(a);
            if (url) block.href = url;
            else linkCheck("Quote attribution", a);
          }
          blocks.push(block);
        } else if (kind === "Grid 1x2") {
          /* Both slots, hidden or not, as Column 1 and Column 2 (a hidden slot sits
             where the other one does, so its position can't order them) */
          const colNo = n => Number(/column\s*(\d)/i.exec(role(n) ?? n.name)?.[1] ?? 0);
          const slots = (b.children ?? []).filter(c => c.type === "SLOT").sort((x, y) => colNo(x) - colNo(y) || byPosition(x, y));
          if (slots.length !== 2) { r.errors.push(`Grid 1x2 has ${slots.length} slots, not 2`); continue; }
          if (slots.every(x => !visible(x))) { r.errors.push("Grid 1x2 has both columns hidden"); continue; }
          const hiddenCol = slots.findIndex(x => !visible(x));
          const columns = slots.map(slotNode => {
            if (!visible(slotNode)) return null;
            const inner = (slotNode.children ?? []).filter(c => visible(c) && c.type === "INSTANCE");
            if (!inner.length) return null;
            if (inner.length > 1) r.errors.push(`a Grid 1x2 column holds ${inner.length} components (the site shows one)`);
            const c = inner[0];
            const ck = kindOf(c);
            if (ck === "Text Column") {
              const col = { type: "text-column", paragraphs: [] };
              const st = say("Text Column title", find(c, "Section title", "TEXT")?.characters);
              if (st) col.sectionTitle = st;
              const content = find(c, "Content");
              const paras = (content?.children ?? []).filter(visible).sort(byPosition);
              for (const p of paras) {
                const titleNode = p.type === "TEXT" ? null : find(p, "Title", "TEXT");
                const textNode_ = p.type === "TEXT" ? p : find(p, "Text", "TEXT");
                const title = say("Text Column paragraph title", titleNode?.characters);
                const text = say("Text Column paragraph", textNode_?.characters);
                linkCheck("Text Column", textNode_);
                if (!text && !title) continue;
                col.paragraphs.push(title ? { title, text } : { text });
              }
              return col;
            }
            if (ck === "Related") {
              /* "More work": project cards, read like Work cards. Each card's
                 title is matched to a case study page after every frame is read
                 (relatedCards); the card's own Video URL is kept. No image: the
                 page draws the linked page's Work card. */
              const col = { type: "related", title: say("Related title", find(c, "Title", "TEXT")?.characters), cards: [] };
              const cards = [];
              walkVisible(c, x => { if (x.type === "INSTANCE" && kindOf(x) === "Image and Text") { cards.push(x); return false; } });
              const items = cards.sort(byPosition).map(card => {
                const title = say("More work card title", find(card, "Primary", "TEXT")?.characters);
                const t = tagInstance(card);
                const entry = {};
                video(card, `More work card "${title}"`, entry);
                return { title, tags: t ? tagsIn(t, `More work card "${title}" tags`) : [], entry };
              });
              related.push({ col, items });
              return col;
            }
            r.errors.push(`a Grid 1x2 column holds "${ck ?? c.name}", which the site has no component for`);
            return null;
          });
          const grid = { type: "grid-1x2", columns };
          if (hiddenCol >= 0) grid.hidden = hiddenCol + 1;
          blocks.push(grid);
        } else {
          r.errors.push(`block "${kind ?? b.name}" has no component on the site`);
        }
      }
      if (!lockup?.lines.length) r.errors.push("no Text Lockup with a title");
      /* Every video, checked with Framerate: a missing or private one is left
         out; one that couldn't be checked fails the page (its previous file stays) */
      for (const v of videos) {
        const status = await framerateVideo(v.url);
        if (status.gone) { delete v.target.video; r.warnings.push(`${v.where}: Video URL ${v.url}: ${status.gone}; left out`); }
        else if (status.unknown) r.errors.push(`${v.where}: Video URL ${v.url} could not be checked with Framerate (${status.unknown})`);
      }
      r.videos = videos.filter(v => v.target.video).map(v => `${v.where}: ${v.url}`);

      /* Content rules */
      for (const { where, text } of texts) {
        const word = text.match(PLACEHOLDER_WORDS)?.[0];
        if (word) r.errors.push(`placeholder text in ${where}: "${text.length > 60 ? text.slice(0, 57) + "…" : text}"`);
        else if (PLACEHOLDER_TEXTS.includes(text.toLowerCase())) r.errors.push(`placeholder text in ${where}: "${text}"`);
      }
      if (r.errors.length) continue;

      /* Images: the original upload, up to 2560 wide, WebP. Made in memory first and
         written only once every image of the page is ready, so a failed page keeps
         its previous images whole. */
      const staged = [];
      for (const job of images) {
        const url = imageUrls[job.ref];
        if (!url) { r.errors.push(`${job.name}: Figma returned no URL for the image`); continue; }
        const res = await fetch(url);
        if (!res.ok) { r.errors.push(`${job.name}: image download failed (${res.status})`); continue; }
        let input = Buffer.from(await res.arrayBuffer());
        const transformed = job.fill.scaleMode !== "FILL" || job.fill.imageTransform;
        if (transformed) {
          /* Cropped or positioned in Figma: export the shape as Figma draws it, at the original's resolution */
          const meta = await sharp(input).metadata();
          const w = job.shape.absoluteBoundingBox?.width || 1;
          const scale = Math.max(1, Math.min(4, Math.min(meta.width ?? w, MAX_WIDTH) / w));
          const render = await api(`/images/${file}?ids=${encodeURIComponent(job.shape.id)}&format=png&scale=${scale.toFixed(2)}`);
          const rendered = render.images?.[job.shape.id];
          if (!rendered) { r.errors.push(`${job.name}: Figma could not export the cropped image`); continue; }
          const rres = await fetch(rendered);
          if (!rres.ok) { r.errors.push(`${job.name}: exported image download failed (${rres.status})`); continue; }
          input = Buffer.from(await rres.arrayBuffer());
          const how = { FIT: "fitted inside its frame (Fit)", STRETCH: "cropped (Crop)", TILE: "tiled (Tile)" }[job.fill.scaleMode] ?? `positioned (${job.fill.scaleMode})`;
          r.warnings.push(`${job.name}: ${how} in Figma, so exported as Figma draws it`);
        }
        const out = await sharp(input).rotate().resize({ width: MAX_WIDTH, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
        const { width, height } = await sharp(out).metadata();
        if (width < MIN_WIDTH) r.warnings.push(`${job.name}: ${width}px wide (under ${MIN_WIDTH})`);
        staged.push({ file: `${job.name}.webp`, out });
        job.width = width; job.height = height;
      }
      if (r.errors.length) continue;
      // Real sizes into the data
      const sized = new Map(images.map(j => [j.src, j]));
      const size = img => { const j = sized.get(img.src); if (j) { img.width = j.width; img.height = j.height; } };
      for (const b of blocks) {
        if (b.type === "image-single") size(b.image);
        if (b.type === "image-double") b.images.forEach(size);
      }

      const title = lockup.lines[0].replace(/\.\s*$/, "");
      const intro = lockup.lines[1] ?? "";
      r.fallbacks.push(`page title "${title} — Dave Clark"`);
      if (intro) r.fallbacks.push(`description "${intro}" (the intro line)`);
      else r.warnings.push("no intro line, so no description");
      const study = { slug, title, intro, tags: lockup.tags ?? [], description: intro, blocks };
      ready.push({ r, slug, study, staged, related });
    } catch (e) {
      /* Anything unexpected (a Figma or download error) blocks this page only */
      r.errors.push(`the pull stopped on this page: ${e.message}`);
    }
  }

  /* ---------- More work: link each card to its page ---------- */
  /* The pages the site will have: every page read from Figma, by its Figma
     title, and any previous file with no frame (still built) */
  const previous = {};
  for (const s of before) previous[s] = JSON.parse(await readFile(join(OUT_DIR, `${s}.json`), "utf8"));
  const titles = new Map();
  for (const { study } of ready) titles.set(normTitle(study.title), study.slug);
  for (const s of before) if (!ready.some(p => p.slug === s) && !titles.has(normTitle(previous[s].title))) titles.set(normTitle(previous[s].title), s);
  const work = await readJson("work");
  const order = tags.map(t => t.slug);
  for (const p of ready) {
    for (const { col, items } of p.related) {
      const { links, errors } = relatedCards(p.slug, items.map(x => x.title), titles);
      p.r.errors.push(...errors);
      col.cards = items.map((x, i) => (x.entry.video ? { page: links[i], video: x.entry.video } : { page: links[i] }));
      items.forEach((x, i) => {
        if (!links[i]) return;
        p.r.related.push(`"${x.title}" → /work/${links[i]}/${CARD_OVERRIDES[x.title] ? " (override)" : ""}`);
        /* The card is drawn as that page's Work card, which shows the first 3 of its tags */
        const card = [...work.featured, ...work.projects].find(w => w.href === `/work/${links[i]}/`);
        if (!card) { p.r.warnings.push(`More work card "${x.title}": no Work card links to /work/${links[i]}/ yet, so the page can't draw it (the build fails until one does)`); return; }
        const shown = [...new Set(card.tags)].sort((a, b) => order.indexOf(a) - order.indexOf(b)).slice(0, 3);
        if (x.tags.length && (x.tags.length !== shown.length || x.tags.some(t => !shown.includes(t)))) {
          p.r.warnings.push(`More work card "${x.title}": Figma shows tags ${x.tags.join(", ")}; the card shows its Work card's ${shown.join(", ")}`);
        }
      });
    }
  }
  /* A card must link to a page the site will have: one written now, or a
     previous file kept. A page blocked above (with no previous file) drops out,
     so check again until nothing changes. */
  let publish = ready.filter(p => !p.r.errors.length);
  for (let again = true; again;) {
    const onSite = new Set([...before, ...publish.map(p => p.slug)]);
    again = false;
    for (const p of publish) {
      const missing = p.related.flatMap(({ col }) => col.cards.map(c => c.page)).filter(pg => pg && !onSite.has(pg));
      if (missing.length) { p.r.errors.push(`More work links to ${[...new Set(missing)].map(m => `/work/${m}/`).join(", ")}, which is blocked and has no previous file`); again = true; }
    }
    publish = publish.filter(p => !p.r.errors.length);
  }

  /* ---------- More work loop ---------- */
  /* Every page the site will build: this run's, else the previous file kept */
  const site = {};
  for (const s of before) site[s] = previous[s];
  for (const p of publish) site[p.slug] = p.study;
  const firstCard = study => {
    const cols = study.blocks.flatMap(b => (b.type === "grid-1x2" ? b.columns : [])).filter(c => c?.type === "related");
    return cols.at(-1)?.cards?.[0]?.page ?? null;
  };
  const loop = relatedLoop(Object.fromEntries(Object.entries(site).map(([s, study]) => [s, firstCard(study)])));

  /* ---------- Write ---------- */
  if (!loop.error) {
    for (const { r, slug, study, staged } of publish) {
      await io.mkdir(join(IMG_DIR, slug));
      const keep = new Set();
      for (const { file: name, out } of staged) {
        const path = join(IMG_DIR, slug, name);
        let old = null;
        try { old = await readFile(path); } catch { /* new image */ }
        if (!old || !old.equals(out)) { await io.writeFile(path, out); changed.push(path); }
        keep.add(name);
      }
      // Images of this page no longer in Figma (and the old More work card images)
      for (const f of await readdir(join(IMG_DIR, slug))) {
        if (f.endsWith(".webp") && !keep.has(f)) { await io.rm(join(IMG_DIR, slug, f)); changed.push(join(IMG_DIR, slug, f)); }
      }
      await writeJson(`case-studies/${slug}`, study);
      built.push(slug);
      r.status = before.has(slug) ? "updated" : "new";
    }
  }

  /* ---------- Work page links ---------- */
  const present = (await readdir(OUT_DIR)).filter(f => f.endsWith(".json")).map(f => f.replace(/\.json$/, ""));
  const pageTitles = new Map();
  for (const s of present) {
    const study = JSON.parse(await readFile(join(OUT_DIR, `${s}.json`), "utf8"));
    pageTitles.set(normTitle(study.title), s);
  }
  const links = { linked: [], none: [] };
  const used = new Set();
  for (const p of [...work.featured, ...work.projects]) {
    const target = pageForCard(p.title, pageTitles);
    if (target) {
      p.href = `/work/${target}/`;
      used.add(target);
      links.linked.push(`${p.title} → /work/${target}/${CARD_OVERRIDES[p.title] ? " (override)" : ""}`);
    } else {
      delete p.href;
      links.none.push(p.title);
    }
  }
  if (!loop.error) await writeJson("work", work);
  const unlinked = present.filter(s => !used.has(s));

  /* ---------- Report ---------- */
  const lines = ["## Case studies from Figma", ""];
  for (const r of report.sort((a, b) => a.slug.localeCompare(b.slug))) {
    const kept = r.errors.length && present.includes(r.slug);
    const head = r.errors.length ? `⛔ \`${r.address}\` blocked${kept ? " (previous file kept)" : ""}`
      : loop.error ? `⏸ \`${r.address}\` passed, but not written (More work loop, below)`
      : `✅ \`${r.address}\` ${io.dry ? "read and checked (dry run)" : r.status === "new" ? "built" : "written"}`;
    lines.push(`- ${head}`);
    for (const e of r.errors) lines.push(`  - fails: ${e}`);
    for (const w of r.warnings) lines.push(`  - warning: ${w}`);
    for (const v of r.videos) lines.push(`  - video: ${v}`);
    if (r.related.length) lines.push(`  - more work: ${r.related.join("; ")}`);
    if (!r.errors.length && r.fallbacks.length) {
      const alt = r.fallbacks.filter(f => f.startsWith("alt text")).length;
      const other = r.fallbacks.filter(f => !f.startsWith("alt text"));
      lines.push(`  - fallbacks: ${[alt ? `alt text from captions (${alt} images)` : "", ...other].filter(Boolean).join("; ")}`);
    }
  }
  lines.push("", "### More work loop", "");
  if (loop.error) lines.push(`⛔ The first More work cards don't form one loop through every case study: ${loop.error}. No case study file was written. Fix the cards in Figma and run the pull again.`);
  else lines.push(`Each page's first More work card leads to the next, through all ${loop.loop.length - 1} pages:`, "", loop.loop.map(s => `\`${s}\``).join(" → "));
  lines.push("", "### Work page links", "");
  lines.push(`- Linked: ${links.linked.join("; ") || "none"}`);
  lines.push(`- Cards with no page (no link): ${links.none.join(", ") || "none"}`);
  lines.push(`- Pages with no Work card (still built): ${unlinked.join(", ") || "none"}`);
  /* A file with no frame of that name in Figma is kept and still built: flagged so it can be removed by hand */
  const orphans = present.filter(s => !report.some(r => r.slug === s));
  if (orphans.length) lines.push("", `⚠️ No Figma frame for ${orphans.map(s => `\`/work/${s}/\``).join(", ")}: the previous file is still built. Delete it (and its images) if the page is gone.`);
  const text = lines.join("\n") + "\n";
  console.log(text);
  await io.writeFile("figma-pull-report.md", text);
  if (loop.error) throw new Error(`More work loop: ${loop.error}. No case study file was written (see figma-pull-report.md).`);
  return { built, report };
}
