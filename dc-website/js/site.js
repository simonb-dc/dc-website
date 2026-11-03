/* ------------------------------------------------------------
   RENDER SERVICES + CAROUSELS
   Each carousel keeps its own state. Swipe works natively;
   arrows wrap around (5 → 1, 1 → 5).
   ------------------------------------------------------------ */
const arrow = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`;
const esc = s => s.replace(/[&<>"]/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));

document.getElementById("services").innerHTML = SERVICES.map(s => `
  <section class="service" id="${s.id}" aria-labelledby="${s.id}-title">
    <div class="service__text">
      <h2 class="t-h2" id="${s.id}-title">${s.title}</h2>
      <div class="service__body">
        <p class="t-body">${esc(s.overview)}</p>
        <ul class="tags t-small">${s.tags.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      </div>
    </div>
    <div class="carousel" role="region" aria-roledescription="carousel" aria-label="${s.title} projects">
      <div class="carousel__track" tabindex="0">
        ${s.slides.map((sl, i) => `<div class="carousel__slide${sl.img ? "" : " ph"}" role="group" aria-roledescription="slide" aria-label="${i+1} of ${s.slides.length}: ${esc(sl.client)}">${sl.img ? `<img src="${sl.img}" alt="${esc(sl.alt)}" width="1000" height="600"${i ? ' loading="lazy"' : ""}>` : `${esc(sl.client)} image`}</div>`).join("")}
      </div>
      <div class="carousel__meta">
        <div class="carousel__caption t-h4" aria-live="polite">
          <p data-client>${esc(s.slides[0].client)}</p>
          <p data-outline>${esc(s.slides[0].outline)}</p>
        </div>
        <div class="carousel__arrows">
          <button class="arrow" type="button" aria-label="Previous project" data-dir="-1">${arrow("M13 8H3M7 4L3 8l4 4")}</button>
          <button class="arrow" type="button" aria-label="Next project" data-dir="1">${arrow("M3 8h10M9 4l4 4-4 4")}</button>
        </div>
      </div>
    </div>
  </section>`).join("");

document.querySelectorAll(".carousel").forEach((el, n) => {
  const data = SERVICES[n].slides;
  const track = el.querySelector(".carousel__track");
  const client = el.querySelector("[data-client]");
  const outline = el.querySelector("[data-outline]");
  let index = 0;

  const show = i => {
    index = (i + data.length) % data.length;
    track.scrollTo({ left: track.clientWidth * index });
    update();
  };
  const update = () => {
    client.textContent = data[index].client;
    outline.textContent = data[index].outline;
  };
  el.querySelectorAll(".arrow").forEach(b => b.addEventListener("click", () => show(index + Number(b.dataset.dir))));
  track.addEventListener("keydown", e => {
    if (e.key === "ArrowRight") { e.preventDefault(); show(index + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); show(index - 1); }
  });
  let t;
  track.addEventListener("scroll", () => {
    clearTimeout(t);
    t = setTimeout(() => {
      const i = Math.round(track.scrollLeft / track.clientWidth);
      if (i !== index) { index = i; update(); }
    }, 80);
  }, { passive: true });
  window.addEventListener("resize", () => { track.scrollTo({ left: track.clientWidth * index, behavior: "auto" }); });
});

/* ------------------------------------------------------------
   TEAM LOCATION TABS
   ------------------------------------------------------------ */
const tabs = document.querySelector(".team__tabs");
tabs.innerHTML = TEAM.map((p, i) =>
  `<button class="team__tab" role="tab" type="button" id="tab-${p.id}" aria-controls="team-panel" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${p.label}</button>`).join("");
const setTeam = id => {
  const p = TEAM.find(x => x.id === id);
  tabs.querySelectorAll(".team__tab").forEach(b => {
    const on = b.id === "tab-" + id;
    b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1;
  });
  document.querySelector("[data-team-name]").textContent = p.name;
  document.querySelector("[data-team-role]").innerHTML = p.role;
  const img = document.querySelector("[data-team-img]");
  img.classList.toggle("ph", !p.img);
  img.innerHTML = p.img ? `<img src="${p.img}" alt="Portrait of ${p.name}" width="400" height="400">` : `<span role="img" aria-label="Portrait of ${p.name}">Portrait</span>`;
  document.getElementById("team-panel").setAttribute("aria-labelledby", "tab-" + id);
};
tabs.addEventListener("click", e => { const b = e.target.closest(".team__tab"); if (b) setTeam(b.id.slice(4)); });
tabs.addEventListener("keydown", e => {
  if (!["ArrowRight","ArrowLeft"].includes(e.key)) return;
  const list = [...tabs.children], cur = list.findIndex(b => b.getAttribute("aria-selected") === "true");
  const next = list[(cur + (e.key === "ArrowRight" ? 1 : -1) + list.length) % list.length];
  setTeam(next.id.slice(4)); next.focus();
});
setTeam("NZ");

/* Link the contact form's location to the team card */
document.querySelectorAll('input[name="location"]').forEach(r =>
  r.addEventListener("change", () => { if (TEAM.some(p => p.id === r.value)) setTeam(r.value); }));

document.querySelector(".form").addEventListener("submit", e => {
  e.preventDefault();
  e.target.querySelector(".form__note").textContent = "Form sending isn’t connected in this preview. In the real build it goes to your form service.";
});

/* ------------------------------------------------------------
   MOBILE MENU
   ------------------------------------------------------------ */
const menu = document.getElementById("menu");
const opener = document.querySelector("[data-menu-open]");
const setMenu = open => {
  menu.dataset.open = open; opener.setAttribute("aria-expanded", open);
  document.body.style.overflow = open ? "hidden" : "";
  if (open) menu.querySelector("[data-menu-close]").focus(); else opener.focus();
};
opener.addEventListener("click", () => setMenu(true));
menu.querySelectorAll("[data-menu-close]").forEach(b => b.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", e => { if (e.key === "Escape" && menu.dataset.open === "true") setMenu(false); });

/* ------------------------------------------------------------
   THEME — the light/dark switch that Figma Sites couldn't do
   ------------------------------------------------------------ */
const root = document.documentElement, toggle = document.querySelector("[data-theme-toggle]");
const isDark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
const label = () => toggle.textContent = isDark() ? "Switch to light mode" : "Switch to dark mode";
try { const saved = localStorage.getItem("dc-theme"); if (saved) root.dataset.theme = saved; } catch (e) {}
label();
toggle.addEventListener("click", () => {
  root.dataset.theme = isDark() ? "light" : "dark";
  try { localStorage.setItem("dc-theme", root.dataset.theme); } catch (e) {}
  label();
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", label);
