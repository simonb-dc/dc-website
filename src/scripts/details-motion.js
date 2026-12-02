/* Accordion and Wider Team rows (<details data-details-motion>): the row's
   height opens and closes over --motion-duration-medium with --motion-ease-out
   (Figma Motion "accordion expand", 300ms ease-out), read from the CSS at the
   time of the click so the tokens stay the only source.

   Rows that share a `name` are exclusive. The browser would close the open
   one instantly when another opens, so while a row opens its `name` is
   lifted and the other open row closes with the same animation; the name is
   put back once that row has closed. A closing row carries data-closing
   until it has closed (Accordion + Image ignores it when picking its image).

   A run cut short (another click) still ends its bookkeeping, so a row never
   keeps a lifted name. With reduced motion (followed live: turning it on
   ends every running row at once), data-motion="off" (the gallery), no Web
   Animations support or motion tokens that can't be read, nothing is
   intercepted: the native instant toggle runs. With JS off the rows are plain <details>. Keyboard access is native:
   Enter and Space on the summary fire the same click. */

const running = new Map();

function motionOn() {
  return document.documentElement.dataset.motion !== "off"
    && !matchMedia("(prefers-reduced-motion: reduce)").matches
    && typeof Element.prototype.animate === "function";
}

/** The tokens' duration and easing, or null if they can't be read (the native toggle runs) */
function timing() {
  const s = getComputedStyle(document.documentElement);
  const raw = s.getPropertyValue("--motion-duration-medium").trim();
  const duration = raw.endsWith("ms") ? parseFloat(raw) : parseFloat(raw) * 1000;
  const easing = s.getPropertyValue("--motion-ease-out").trim();
  return duration > 0 && easing ? { duration, easing } : null;
}

/** Put a row's lifted group name back (a closed row can always take it back) */
function restoreName(d) {
  if (d.dataset.detailsName && !d.hasAttribute("name")) d.setAttribute("name", d.dataset.detailsName);
}

/** The row's height with only its summary showing (border-box, as the page sets) */
function closedHeight(d) {
  const s = getComputedStyle(d);
  const summary = d.querySelector(":scope > summary");
  return summary.offsetHeight + parseFloat(s.borderTopWidth) + parseFloat(s.borderBottomWidth) + parseFloat(s.paddingTop) + parseFloat(s.paddingBottom);
}

/** Stop a row's run where it is. Its done callback still runs (a cut-short
    run counts as ended), so a lifted name always comes back. With `settle`
    (motion turned off part way) the row jumps to where the run was going. */
function finish(d, settle = false) {
  const r = running.get(d);
  if (!r) return;
  running.delete(d);
  r.anim.cancel();
  d.style.overflow = "";
  if (settle && !r.open) { d.removeAttribute("data-closing"); d.open = false; }
  if (!r.open && !d.hasAttribute("data-closing")) restoreName(d);
  r.done?.();
}

function run(d, open, t, done) {
  const from = d.offsetHeight; // the animated height if a run is under way
  finish(d);
  if (open) { d.removeAttribute("data-closing"); d.open = true; }
  const to = open ? d.offsetHeight : closedHeight(d);
  if (!open) d.setAttribute("data-closing", "");
  d.style.overflow = "hidden";
  const anim = d.animate({ height: [`${from}px`, `${to}px`] }, t);
  running.set(d, { anim, open, done });
  anim.onfinish = () => {
    if (running.get(d)?.anim !== anim) return;
    running.delete(d);
    d.style.overflow = "";
    if (!open) { d.removeAttribute("data-closing"); d.open = false; restoreName(d); }
    done?.();
  };
}

/* Reduced motion turned on part way: every running row ends where it was going, at once */
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", e => {
  if (e.matches) [...running.keys()].forEach(d => finish(d, true));
});

document.addEventListener("click", e => {
  const summary = e.target instanceof Element ? e.target.closest("details[data-details-motion] > summary") : null;
  if (!summary) return;
  const d = summary.parentElement;
  const t = motionOn() ? timing() : null;
  if (!t) { finish(d, true); restoreName(d); return; } // the native toggle runs
  e.preventDefault();
  const opening = !d.open || d.hasAttribute("data-closing");
  if (!opening) { run(d, false, t); return; }
  const name = d.getAttribute("name") || d.dataset.detailsName;
  if (name) {
    d.dataset.detailsName = name;
    d.removeAttribute("name"); // keep the browser from closing the open row instantly
    // The group's other open rows, including one whose name is lifted because it is still opening
    const others = [...document.querySelectorAll("details[data-details-motion][open]")]
      .filter(o => o !== d && !o.hasAttribute("data-closing") && (o.getAttribute("name") || o.dataset.detailsName) === name);
    let left = others.length;
    const restore = () => { if (!d.hasAttribute("name") && !d.hasAttribute("data-closing")) d.setAttribute("name", name); };
    others.forEach(o => run(o, false, t, () => { if (--left === 0) restore(); }));
    run(d, true, t, () => { if (left === 0) restore(); });
  } else {
    run(d, true, t);
  }
});
