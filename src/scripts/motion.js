/* Section reveal. Inlined in <head> by BaseLayout so it runs before first paint.
   Adds .motion-ready to <html> (which hides sections below the fold) and
   .is-in to each `main [data-section]` as it scrolls into view. It must never
   leave content hidden: any failure, or a stalled start, removes .motion-ready.
   Content photos (`main img[data-fade]`) also fade in once loaded: they get
   .is-loaded straight away if already complete (no fade), otherwise on load
   (after decode, at most 300ms) or error, so a broken image still shows its alt text.
   Home videos (`video[data-src]`: Hero cards and the feature band) have no
   src in the HTML, so nothing downloads until this script decides. Each one
   gets its src and plays when it scrolls into view, and pauses when it
   leaves. It is never loaded (the poster shows) below 640 wide, with
   Save-Data on, on a slow-2g/2g/3g connection, or with reduced motion on; a
   playing video pauses if one of those turns on (all followed live). A video
   stopped mid-play holds its current frame. Without JS, posters only. This
   runs before the reduced-motion early return below. A video with no
   data-src is left alone (tests take videos out this way).
   Note: Sections added to the page later (after setup) must be observed too,
   or they stay hidden. */
(function () {
  var root = document.documentElement;
  try {
    /* Home videos: load and play in view, poster only where that would cost too much (see above). */
    /* Its own try: a failure here leaves the posters and never stops the reveal below. */
    try { if (window.matchMedia && "IntersectionObserver" in window) {
      var rm = matchMedia("(prefers-reduced-motion: reduce)");
      var wide = matchMedia("(min-width: 640px)"); // the Tablet breakpoint
      var conn = navigator.connection;
      var allowed = function () {
        return wide.matches && !rm.matches &&
          !(conn && (conn.saveData || /^(slow-2g|2g|3g)$/.test(conn.effectiveType || "")));
      };
      var inView = [];
      var run = function (v) {
        if (!v.hasAttribute("data-src")) return;
        if (inView.indexOf(v) >= 0 && allowed()) {
          if (!v.getAttribute("src")) v.setAttribute("src", v.getAttribute("data-src"));
          var p = v.play(); if (p && p.catch) p.catch(function () {});
        } else if (!v.paused) v.pause();
      };
      var vio = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          var i = inView.indexOf(e.target);
          if (e.isIntersecting && i < 0) inView.push(e.target);
          if (!e.isIntersecting && i >= 0) inView.splice(i, 1);
          run(e.target);
        });
      });
      var all = function () { document.querySelectorAll("video[data-src]").forEach(run); };
      var watch = function (mq) { if (mq.addEventListener) mq.addEventListener("change", all); };
      watch(rm); watch(wide);
      if (conn && conn.addEventListener) conn.addEventListener("change", all);
      var observe = function () { document.querySelectorAll("video[data-src]").forEach(function (v) { vio.observe(v); }); };
      if (document.readyState !== "loading") observe();
      else document.addEventListener("DOMContentLoaded", observe);
    } } catch (err) {}
    if (!root.classList) return;
    /* Capturing listener added now, so no image load/error is missed. It runs
       whatever the motion setting, so a header photo's grey frame (shown with
       JS on, see styles/motion.css) always drops once the photo is in. */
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
