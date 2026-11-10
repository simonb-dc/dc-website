import type { Page } from "@playwright/test";

/* Load every lazy image, wait for each one to be decoded, wait for fonts, reveal every section (scroll through, back to top, wait for motion to finish),
   so full-page measurements and screenshots see the finished page. Images use
   decoding="async", so "loaded" alone is not enough: Chrome can paint them a
   moment later and two consecutive screenshots then differ. */
export async function settle(page: Page) {
  await page.evaluate(async () => {
    document.querySelectorAll<HTMLImageElement>("img[loading=lazy]").forEach(img => { img.loading = "eager"; });
    await Promise.all([...document.images].map(img =>
      img.complete ? null : new Promise(done => { img.onload = img.onerror = done; })));
    await Promise.all([...document.images].map(img => img.decode().catch(() => {})));
    await document.fonts.ready;
    /* Videos: reload without autoplay so each shows its poster, then wait for
       the posters, so screenshots don't depend on how far a video has played. */
    const videos = [...document.querySelectorAll("video")];
    videos.forEach(v => { v.removeAttribute("autoplay"); v.pause(); v.load(); });
    await Promise.all(videos.filter(v => v.poster).map(v => {
      const img = new Image(); img.src = v.poster;
      return img.decode().catch(() => {});
    }));
    /* Scroll through the page so every section has revealed (motion is on in
       tests), then return to the top. */
    const step = Math.max(window.innerHeight - 100, 200);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    window.scrollTo(0, 0);
    /* Content photos fade in once loaded (is-loaded); wait for that, then
       for the fade, so every image rests at opacity 1. */
    for (let i = 0; i < 50; i++) {
      const pending = [...document.querySelectorAll("main img[data-fade]")].filter(img => !img.classList.contains("is-loaded"));
      if (!pending.length || !document.documentElement.classList.contains("motion-ready")) break;
      await new Promise(r => setTimeout(r, 50));
    }
    const stuck = [...document.querySelectorAll<HTMLImageElement>("main img[data-fade]")]
      .filter(img => !img.classList.contains("is-loaded") && document.documentElement.classList.contains("motion-ready"));
    if (stuck.length) throw new Error("Images still not faded in: " + stuck.map(i => i.getAttribute("src")).join(", "));
    /* Wait for every transition and animation to reach its resting state. */
    for (let i = 0; i < 20; i++) {
      const running = document.getAnimations().filter(a => a.playState === "running");
      if (!running.length) break;
      await Promise.all(running.map(a => a.finished.catch(() => {})));
    }
  });
}
