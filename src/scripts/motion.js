/* Section reveal. Inlined in <head> by BaseLayout so it runs before first paint.
   Adds .motion-ready to <html> (which hides sections below the fold) and
   .is-in to each `main [data-section]` as it scrolls into view. It must never
   leave content hidden: any failure, or a stalled start, removes .motion-ready.
   Content photos (`main img[data-fade]`) also fade in once loaded: they get
   .is-loaded straight away if already complete (no fade), otherwise on load
   (after decode, at most 300ms) or error, so a broken image still shows its alt text.
   Note: Sections added to the page later (after setup) must be observed too,
   or they stay hidden. */
(function () {
  var root = document.documentElement;
  try {
    if (!("IntersectionObserver" in window) || !root.classList) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (root.getAttribute("data-motion") === "off") return;
    root.classList.add("motion-ready");
    var started = false;
    /* Capturing listener added now, so no image load/error is missed. */
    var show = function (img) { img.classList.add("is-loaded"); };
    var onDone = function (e) {
      var img = e.target;
      if (!img || img.tagName !== "IMG" || !img.hasAttribute("data-fade")) return;
      if (e.type === "load" && img.decode) {
        /* 300 is a safety timeout in ms (never wait longer for decode), not a motion duration. */
        var done = function () { show(img); };
        Promise.race([img.decode(), new Promise(function (r) { setTimeout(r, 300); })]).then(done, done);
      } else show(img);
    };
    document.addEventListener("load", onDone, true);
    document.addEventListener("error", onDone, true);
    var safety = setTimeout(function () { if (!started) root.classList.remove("motion-ready"); }, 3000);
    var setup = function () {
      try {
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (e) {
            if (!e.isIntersecting) return;
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          });
        });
        document.querySelectorAll("main [data-section]").forEach(function (el) { io.observe(el); });
        /* Keyboard focus inside a still-hidden section reveals it at once. */
        document.addEventListener("focusin", function (e) {
          var s = e.target && e.target.closest && e.target.closest("main [data-section]");
          if (s) { s.classList.add("is-in"); io.unobserve(s); }
        }, true);
        /* Images already loaded (or broken) before setup show at once, no fade. */
        document.querySelectorAll("main img[data-fade]").forEach(function (img) {
          if (img.complete) { img.classList.add("is-loaded", "fade-skip"); }
        });
        started = true;
        clearTimeout(safety);
      } catch (err) { root.classList.remove("motion-ready"); }
    };
    if (document.readyState !== "loading") setup();
    else document.addEventListener("DOMContentLoaded", setup);
  } catch (err) { root.classList.remove("motion-ready"); }
})();
