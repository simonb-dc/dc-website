// CSS cascade check (no dependencies).
//
// Component styles live next to each component and are loaded by the component itself, so the
// order in which Astro puts the stylesheets on a page is not fixed. The cascade must therefore
// never depend on file order between two stylesheets. Cascade layers (`@layer base, components,
// pages, motion, gallery`) set the order between groups; inside one layer, two rules that can
// style the same element with the same property at the same specificity must be in the same file.
//
// `findOrderDependencies(files)` lists every such pair. `tests/css-cascade.spec.ts` fails on any.
// A pair is only reported when both rules can match one element: same pseudo-element, and their
// subject classes appear together on one element somewhere in src/ (a class that appears in no
// class attribute, for example one added by script or built from a template, matches anything).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "");

function splitTop(s, ch) {
  const parts = []; let depth = 0, cur = "";
  for (const c of s) {
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    if (c === ch && depth === 0) { parts.push(cur); cur = ""; } else cur += c;
  }
  parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

/** Specificity as [ids, classes, types]. */
export function specificity(sel) {
  let s = sel, a = 0, b = 0, c = 0;
  // functional pseudo-classes: :where() adds nothing; :not/:is/:has add their most specific argument
  s = s.replace(/:(where|not|is|has)\(((?:[^()]|\([^()]*\))*)\)/g, (_, fn, arg) => {
    if (fn !== "where") {
      const best = splitTop(arg, ",").map(specificity).sort(cmpSpec).pop() || [0, 0, 0];
      a += best[0]; b += best[1]; c += best[2];
    }
    return " ";
  });
  s = s.replace(/::[\w-]+(\([^)]*\))?/g, () => { c++; return " "; });
  s = s.replace(/\[[^\]]*\]/g, () => { b++; return " "; });
  s = s.replace(/#[\w-]+/g, () => { a++; return " "; });
  s = s.replace(/\.[\w-]+/g, () => { b++; return " "; });
  s = s.replace(/:[\w-]+(\([^)]*\))?/g, () => { b++; return " "; });
  c += (s.match(/(^|[\s>+~])[a-zA-Z][\w-]*/g) || []).length;
  return [a, b, c];
}
export const cmpSpec = (x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];

function subjectOf(sel) {
  const parts = sel.split(/\s*[>+~]\s*|\s+(?![^(]*\))/);
  const last = parts[parts.length - 1];
  const pseudoEl = (last.match(/::[\w-]+/) || [""])[0];
  const bare = last.replace(/:(not|has|is|where)\((?:[^()]|\([^()]*\))*\)/g, "");
  const classes = [...bare.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
  return { classes, pseudoEl };
}

/** Parse CSS into declarations. `ctx` = { file, group, start }.
 *  @param {string} text
 *  @param {{ file: string, group: string, start?: number }} ctx
 *  @param {{ decls: any[], layerOrder: string[] }} [out] */
export function parseCss(text, ctx, out = { decls: [], layerOrder: [] }) {
  let pos = ctx.start ?? 0;
  const walk = (css, layer, media) => {
    let i = 0;
    while (i < css.length) {
      const semi = css.indexOf(";", i), brace = css.indexOf("{", i);
      if (brace < 0 || (semi >= 0 && semi < brace)) {
        if (semi < 0) break;
        const stmt = css.slice(i, semi).trim();
        const m = stmt.match(/^@layer\s+(.+)$/);
        if (m) for (const name of splitTop(m[1], ",")) if (!out.layerOrder.includes(name)) out.layerOrder.push(name);
        i = semi + 1; continue;
      }
      let depth = 1, k = brace + 1;
      while (depth) { if (css[k] === "{") depth++; else if (css[k] === "}") depth--; k++; }
      const prelude = css.slice(i, brace).trim().replace(/\s+/g, " ");
      const body = css.slice(brace + 1, k - 1);
      if (prelude.startsWith("@layer")) {
        const name = prelude.slice(6).trim();
        if (!out.layerOrder.includes(name)) out.layerOrder.push(name);
        walk(body, name, media);
      } else if (prelude.startsWith("@media") || prelude.startsWith("@supports")) {
        walk(body, layer, [...media, prelude]);
      } else if (!prelude.startsWith("@")) {
        for (const selector of splitTop(prelude, ",")) {
          for (const d of splitTop(body, ";")) {
            const c = d.indexOf(":"); if (c < 0) continue;
            const value = d.slice(c + 1).trim().replace(/\s+/g, " ");
            out.decls.push({
              file: ctx.file, group: ctx.group, pos: pos++, layer, media, selector,
              spec: specificity(selector), subject: subjectOf(selector),
              prop: d.slice(0, c).trim(), value, important: /!important$/.test(value),
            });
          }
        }
      }
      i = k;
    }
  };
  walk(strip(text), null, []);
  return out;
}

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr", "slot"]);

/** Every element in the markup, with the classes of its ancestors in its own file (`context`)
 *  and of its parent (`parent`). Components are followed: an element inside <Logo> also sits
 *  inside every element that wraps <Logo> wherever <Logo> is used. */
export function readMarkup(srcDir) {
  const elements = [], uses = []; // uses: { file: user, target, context, classes }
  const walk = (dir) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if (!n.endsWith(".astro")) continue;
      const s = readFileSync(p, "utf8"), file = relative(srcDir, p);
      const names = new Map([...s.matchAll(/import\s+(\w+)\s+from\s+["'](\.{1,2}\/[^"']+\.astro)["']/g)]
        .map((m) => [m[1], relative(srcDir, join(p, "..", m[2]))]));
      const body = s.replace(/^---[\s\S]*?\n---/, "").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<!--[\s\S]*?-->/g, "");
      const stack = [];
      for (let i = body.indexOf("<"); i >= 0; i = body.indexOf("<", i + 1)) {
        const close = /^<\/([a-zA-Z][\w.-]*)\s*>/.exec(body.slice(i, i + 64));
        if (close) { const at = stack.map((e) => e.tag).lastIndexOf(close[1]); if (at >= 0) stack.length = at; continue; }
        const m = /^<([a-zA-Z][\w.-]*)/.exec(body.slice(i, i + 64)); if (!m) continue;
        let k = i + m[0].length, depth = 0, q = null;
        for (; k < body.length; k++) {
          const c = body[k];
          if (q) { if (c === q) q = null; continue; }
          if (c === '"' || c === "'" || c === "`") { q = c; continue; }
          if (c === "{") depth++; else if (c === "}") depth--;
          else if (c === ">" && depth === 0) break;
        }
        const attrs = body.slice(i + m[0].length, k);
        const cls = attrs.match(/class(?::list)?=(\{(?:[^{}]|\{[^{}]*\})*\}|"[^"]*"|'[^']*')/);
        const classes = new Set(cls ? cls[1].match(/[a-zA-Z][\w-]*/g) : []);
        const context = new Set(stack.flatMap((e) => [...e.classes]));
        const parent = stack.length ? stack[stack.length - 1].classes : null;
        // <Logo> is a component; <Tag> with no import is a dynamic element (const Tag = href ? "a" : "div")
        if (names.has(m[1])) uses.push({ file, target: names.get(m[1]), context, parent, classes });
        else elements.push({ file, tag: /^[a-z]/.test(m[1]) ? m[1].toLowerCase() : null, classes, context, parent });
        if (!attrs.trimEnd().endsWith("/") && !VOID.has(m[1].toLowerCase())) stack.push({ tag: m[1], classes });
      }
      // Elements a script creates (el.className = "video-embed__iframe"): a BEM element class, in this
      // file, inside any of its elements. State classes a script adds (is-in, is-loaded) and class names
      // in data are not read: such a class matches any element (see resolveClass).
      for (const m of s.matchAll(/\.className\s*=\s*["'`]([^"'`$]+)["'`]/g)) {
        const classes = new Set(m[1].match(/[a-zA-Z][\w-]*/g) || []);
        if ([...classes].some((c) => c.includes("__")))
          elements.push({ file, tag: null, classes, context: new Set(elements.filter((e) => e.file === file).flatMap((e) => [...e.classes])), parent: null });
      }
    }
  };
  walk(srcDir);
  // Classes around a file wherever it is used (the component's root takes the class given to it).
  const around = new Map();
  const outside = (file, seen = new Set()) => {
    if (around.has(file)) return around.get(file);
    if (seen.has(file)) return new Set(); seen.add(file);
    const out = new Set();
    for (const u of uses.filter((x) => x.target === file)) {
      for (const c of u.context) out.add(c);
      for (const c of u.classes) out.add(c);
      for (const c of outside(u.file, seen)) out.add(c);
    }
    around.set(file, out);
    return out;
  };
  for (const e of elements) e.ancestors = new Set([...e.context, ...outside(e.file)]);
  // a component's root element also takes the class given at each use (owned by the file that gives it)
  for (const u of uses) elements.push({ file: u.file, tag: null, classes: u.classes, context: new Set(), parent: u.parent, ancestors: new Set([...u.context, ...outside(u.file)]) });
  const known = new Set(elements.flatMap((e) => [...e.classes]));
  const prefixes = [...known].filter((c) => /[-_]$/.test(c));
  return { elements, known, prefixes, uses };
}

/** A class as it appears in the markup: itself, the template prefix it is built from
 *  (section--${rhythm} for .section--feature), or null when no markup names it (added by script). */
function resolveClass(c, markup) {
  if (markup.known.has(c)) return c;
  return markup.prefixes.find((p) => c.startsWith(p)) || null;
}

/** Compounds of a selector, right to left, each with the combinator that joins it to the next. */
function compounds(sel) {
  const bare = sel.replace(/:(not|has|is|where)\((?:[^()]|\([^()]*\))*\)/g, "");
  const parts = bare.split(/\s*([>+~])\s*|\s+/).filter((x) => x !== undefined && x !== "");
  const out = []; let comb = " ";
  for (const p of parts) { if (/^[>+~]$/.test(p)) { comb = p; continue; } out.push({ text: p, comb }); comb = " "; }
  return out; // out[i].comb joins out[i-1] to out[i]
}
function compoundInfo(c, markup) {
  const tagM = c.match(/^([a-zA-Z][\w-]*)/);
  const tag = c.startsWith(":root") ? "html" : tagM ? tagM[1].toLowerCase() : null;
  const classes = [...c.matchAll(/\.([\w-]+)/g)].map((m) => resolveClass(m[1], markup)).filter(Boolean);
  return { tag, classes };
}

/** Can one element match both selectors? Checked against the markup: the subject's tag and
 *  classes, its ancestors' classes (through components), and its parent's for `>`. */
export function canMeet(x, y, markup) {
  if (x.subject.pseudoEl !== y.subject.pseudoEl) return false;
  const cx = compounds(x.selector), cy = compounds(y.selector);
  const sx = compoundInfo(cx[cx.length - 1].text, markup), sy = compoundInfo(cy[cy.length - 1].text, markup);
  if (sx.tag && sy.tag && sx.tag !== sy.tag) return false;
  const tag = sx.tag || sy.tag, need = [...sx.classes, ...sy.classes];
  const sibling = [cx, cy].some((c) => /[+~]/.test(c.map((p) => p.comb).join("")));
  const anc = sibling ? [] : [...cx.slice(0, -1), ...cy.slice(0, -1)].flatMap((c) => compoundInfo(c.text, markup).classes);
  const par = [cx, cy].filter((c) => c.length > 1 && c[c.length - 1].comb === ">").flatMap((c) => compoundInfo(c[c.length - 2].text, markup).classes);
  if (!tag && !need.length && !anc.length) return true; // e.g. [data-section] or * : can be anything
  return markup.elements.some((e) => {
    if (tag && e.tag && e.tag !== tag) return false;
    if (tag && !e.tag && (!need.length || tag === "html" || tag === "body")) return false; // a component root is never <html> or <body>
    if (!need.every((c) => e.classes.has(c))) return false;
    if (!anc.every((c) => e.ancestors.has(c))) return false;
    if (e.parent && !par.every((c) => e.parent.has(c))) return false;
    return true;
  });
}

/** Two media conditions that can never hold at once (hover / no hover, print / screen, or
 *  width ranges that don't overlap). */
function mediaExclusive(a, b) {
  const A = a.join(" "), B = b.join(" ");
  if ((/hover:\s*hover/.test(A) && /hover:\s*none/.test(B)) || (/hover:\s*none/.test(A) && /hover:\s*hover/.test(B))) return true;
  if ((/\bprint\b/.test(A) && /\bscreen\b/.test(B)) || (/\bscreen\b/.test(A) && /\bprint\b/.test(B))) return true;
  const min = (s) => Math.max(0, ...[...s.matchAll(/min-width:\s*(\d+)px/g)].map((m) => +m[1]));
  const max = (s) => Math.min(Infinity, ...[...s.matchAll(/max-width:\s*(\d+(?:\.\d+)?)px/g)].map((m) => +m[1]));
  return max(A) < min(B) || max(B) < min(A);
}

/** Rank of a declaration's layer: unlayered beats every layer (normal declarations). */
const rank = (d, order) => (d.layer === null ? Infinity : order.indexOf(d.layer));

/** Which wins: 1 = x, -1 = y, 0 = depends on file order (different groups). */
export function winner(x, y, order) {
  const rx = rank(x, order), ry = rank(y, order);
  if (rx !== ry) return rx > ry ? 1 : -1;
  const s = cmpSpec(x.spec, y.spec);
  if (s) return s > 0 ? 1 : -1;
  if (x.group !== y.group) return 0;
  return x.pos > y.pos ? 1 : -1;
}

/** Pairs of declarations that may style one element with one property, where the result
 *  depends on stylesheet order. */
export function findOrderDependencies(parsed, markup) {
  const byProp = new Map();
  for (const d of parsed.decls) (byProp.get(d.prop) || byProp.set(d.prop, []).get(d.prop)).push(d);
  const found = [];
  for (const list of byProp.values()) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const x = list[i], y = list[j];
      if (x.group === y.group || x.value === y.value) continue;
      if (winner(x, y, parsed.layerOrder) !== 0) continue;
      if (mediaExclusive(x.media, y.media) || !canMeet(x, y, markup)) continue;
      found.push([x, y]);
    }
  }
  return found;
}

/** The site's stylesheets: global.css and its @imports form one ordered group; every other
 *  stylesheet under src/ is loaded by a component or page and is its own group. */
export function loadSiteCss(root) {
  /** @type {{ decls: any[], layerOrder: string[] }} */
  const parsed = { decls: [], layerOrder: [] };
  const seen = new Set();
  const addChain = (file, group) => {
    if (seen.has(file)) return; seen.add(file);
    const text = readFileSync(file, "utf8");
    // @layer order statements come before @import (CSS requires it), so they count first
    for (const m of strip(text).matchAll(/^\s*@layer\s+([^{;]+);/gm))
      for (const name of splitTop(m[1], ",")) if (!parsed.layerOrder.includes(name)) parsed.layerOrder.push(name);
    for (const m of strip(text).matchAll(/@import\s+"(\.[^"]+)"/g)) addChain(join(file, "..", m[1]), group);
    parseCss(text, { file: relative(root, file), group, start: parsed.decls.length }, parsed);
  };
  // fonts.css and tokens.css load first, unlayered, from BaseLayout
  addChain(join(root, "src/styles/fonts.css"), "global");
  addChain(join(root, "src/styles/tokens.css"), "global");
  addChain(join(root, "src/styles/global.css"), "global");
  const walk = (dir) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) walk(p);
      else if (n.endsWith(".css") && !seen.has(p)) { seen.add(p); parseCss(readFileSync(p, "utf8"), { file: relative(root, p), group: relative(root, p), start: parsed.decls.length }, parsed); }
    }
  };
  walk(join(root, "src"));
  return parsed;
}

/** Stylesheets each .astro file imports (resolved paths, relative to src/). */
function cssImports(srcDir) {
  const out = new Map();
  const walk = (dir) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) walk(p);
      else if (n.endsWith(".astro"))
        out.set(relative(srcDir, p), new Set([...readFileSync(p, "utf8").matchAll(/^import\s+["'](\.{1,2}\/[^"']+\.css)["']/gm)].map((m) => relative(srcDir, join(p, "..", m[1])))));
    }
  };
  walk(srcDir);
  return out;
}

/** Elements whose styles may be missing on a page: a rule's outermost class is rendered by a file
 *  that doesn't load the rule's stylesheet, either itself, through a component it renders, or
 *  through every component that renders it. Stylesheets reached from global.css load everywhere. */
export function findUnloadedStyles(root) {
  const srcDir = join(root, "src");
  const markup = readMarkup(srcDir), parsed = loadSiteCss(root), imports = cssImports(srcDir);
  const children = new Map(), users = new Map();
  for (const u of markup.uses) {
    (children.get(u.file) || children.set(u.file, new Set()).get(u.file)).add(u.target);
    (users.get(u.target) || users.set(u.target, new Set()).get(u.target)).add(u.file);
  }
  const loadsBelow = (file, css, seen = new Set()) => {
    if (seen.has(file)) return false; seen.add(file);
    if (imports.get(file)?.has(css)) return true;
    return [...(children.get(file) || [])].some((c) => loadsBelow(c, css, seen));
  };
  const loaded = (file, css, seen = new Set()) => {
    if (loadsBelow(file, css)) return true;
    if (seen.has(file)) return false; seen.add(file);
    const up = [...(users.get(file) || [])];
    return up.length > 0 && up.every((u) => loaded(u, css, seen));
  };
  const missing = new Set();
  for (const d of parsed.decls) {
    if (d.group === "global") continue;
    const css = relative(srcDir, join(root, d.file));
    const first = compounds(d.selector).map((c) => compoundInfo(c.text, markup).classes).find((c) => c.length);
    if (!first) continue;
    for (const e of markup.elements) {
      if (!first.every((c) => e.classes.has(c)) || loaded(e.file, css)) continue;
      missing.add(`${e.file} renders .${first.join(".")} but does not load ${css}`);
    }
  }
  return [...missing];
}
