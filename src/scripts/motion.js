/* Section reveal. Inlined in <head> by BaseLayout so it runs before first paint.
   Adds .motion-ready to <html> (which hides sections below the fold) and
   .is-in to each `main [data-section]` as it scrolls into view. It must never
   leave content hidden: any failure, or a stalled start, removes .motion-ready.
   Content photos (`main img[data-fade]`) also fade in once loaded: they get
   .is-loaded straight away if already complete (no fade), otherwise on load
   (after decode, at most 300ms) or error, so a broken image still shows its alt text.
   Looping videos (`video[autoplay]`) are paused while reduced motion is on
   (checked whenever one tries to play, and live if the setting changes). A
   video stopped before it starts shows its poster; one stopped mid-play holds
   its current frame. This runs before the reduced-motion early return below.
   Note: Sections added to the page later (after setup) must be observed too,
   or they stay hidden. */
(function () {
  var root = document.documentElement;
  try {
    /* Reduced motion: stop autoplaying videos. Capture-phase `play` catches
       autoplay whenever it fires, including before this script has run to the end. */
    if (window.matchMedia) {
      var rm = matchMedia("(prefers-reduced-motion: reduce)");
      var vids = function () { return document.querySelectorAll("video[autoplay]"); };
      document.addEventListener("play", function (e) {
        if (rm.matches && e.target && e.target.tagName === "VIDEO" && e.target.hasAttribute("autoplay")) e.target.pause();
      }, true);
      var onRm = function () {
        vids().forEach(function (v) {
          if (rm.matches) v.pause();
          else { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        });
      };
      if (rm.addEventListener) rm.addEventListener("change", onRm);
    }
    if (!root.classList) return;
    /* Capturing listener added now, so no image load/error is missed. It runs
       whatever the motion setting, so a header photo's grey frame (shown with
       JS on, see site.css) always drops once the photo is in. */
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
    var markComplete = function () {
      document.querySelectorAll("main img[data-fade]").forEach(function (img) {
        if (img.complete) img.classList.add("is-loaded", "fade-skip");
      });
    };
    var still = !("IntersectionObserver" in window) ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      root.getAttribute("data-motion") === "off";
    if (still) {
      if (document.readyState !== "loading") markComplete();
      else document.addEventListener("DOMContentLoaded", markComplete);
      return;
    }
    root.classList.add("motion-ready");
    var started = false;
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
        markComplete();
        started = true;
        clearTimeout(safety);
      } catch (err) { root.classList.remove("motion-ready"); }
    };
    if (document.readyState !== "loading") setup();
    else document.addEventListener("DOMContentLoaded", setup);
  } catch (err) { root.classList.remove("motion-ready"); }
})();
