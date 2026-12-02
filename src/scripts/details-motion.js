/* Accordion and Wider Team rows (<details data-details-motion>): the row's
   height opens and closes over --motion-duration-medium with --motion-ease-out
   (Figma Motion "accordion expand", 300ms ease-out), read from the CSS at the
   time of the click so the tokens stay the only source.

   Rows that share a `name` are exclusive. The browser would close the open
   one instantly when another opens, so while a row opens its `name` is
   lifted and the other open row closes with the same animation; the name is
   put back once that row has closed. A closing row carries data-closing
   until it has closed (Accordion + Image ignores it when picking its image).

   With reduced motion (followed live), data-motion="off" (the gallery) or no
   Web Animations support, nothing is intercepted: the native instant toggle
   runs. With JS off the rows are plain <details>. Keyboard access is native:
   Enter and Space on the summary fire the same click. */

const running = new WeakMap();

function motionOn() {
  return document.documentElement.dataset.motion !== "off"
    && !matchMedia("(prefers-reduced-motion: reduce)").matches
    && typeof Element.prototype.animate === "function";
}

function timing() {
  const s = getComputedStyle(document.documentElement);
  const raw = s.getPropertyValue("--motion-duration-medium").trim();
  const duration = raw.endsWith("ms") ? parseFloat(raw) : parseFloat(raw) * 1000;
  return { duration: Number.isFinite(duration) ? duration : 0, easing: s.getPropertyValue("--motion-ease-out").trim() || "ease-out" };
}

/** The row's height with only its summary showing (border-box, as the page sets) */
function closedHeight(d) {
  const s = getComputedStyle(d);
  const summary = d.querySelector(":scope > summary");
  return summary.offsetHeight + parseFloat(s.borderTopWidth) + parseFloat(s.borderBottomWidth) + parseFloat(s.paddingTop) + parseFloat(s.paddingBottom);
}

function finish(d) {
  const r = running.get(d);
  if (!r) return;
  running.delete(d);
  r.anim.cancel();
  d.style.overflow = "";
}

function run(d, open, done) {
  const from = d.offsetHeight; // the animated height if a run is under way
  finish(d);
  if (open) { d.removeAttribute("data-closing"); d.open = true; }
  const to = open ? d.offsetHeight : closedHeight(d);
  if (!open) d.setAttribute("data-closing", "");
  d.style.overflow = "hidden";
  const { duration, easing } = timing();
  const anim = d.animate({ height: [`${from}px`, `${to}px`] }, { duration, easing });
  running.set(d, { anim, open });
  anim.onfinish = () => {
    if (running.get(d)?.anim !== anim) return;
    running.delete(d);
    d.style.overflow = "";
    if (!open) { d.removeAttribute("data-closing"); d.open = false; }
    done?.();
  };
}

document.addEventListener("click", e => {
  const summary = e.target instanceof Element ? e.target.closest("details[data-details-motion] > summary") : null;
  if (!summary || !motionOn()) return;
  const d = summary.parentElement;
  e.preventDefault();
  const opening = !d.open || d.hasAttribute("data-closing");
  if (!opening) { run(d, false); return; }
  const name = d.getAttribute("name") || d.dataset.detailsName;
  if (name) {
    d.dataset.detailsName = name;
    d.removeAttribute("name"); // keep the browser from closing the open row instantly
    // The group's other open rows, including one whose name is lifted because it is still opening
    const others = [...document.querySelectorAll("details[data-details-motion][open]")]
      .filter(o => o !== d && !o.hasAttribute("data-closing") && (o.getAttribute("name") || o.dataset.detailsName) === name);
    let left = others.length;
    const restore = () => { if (!d.hasAttribute("name")) d.setAttribute("name", name); };
    others.forEach(o => run(o, false, () => { if (--left === 0) restore(); }));
    run(d, true, () => { if (left === 0) restore(); });
  } else {
    run(d, true);
  }
});
