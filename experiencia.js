const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const reducedData = matchMedia("(prefers-reduced-data: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const compact = matchMedia("(max-height: 530px) and (min-aspect-ratio: 1/1)");
const connection = navigator.connection;
const canMove = () => !reduced.matches && !reducedData.matches && !connection?.saveData;
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));

const menu = document.querySelector(".festival-menu");
const menuButton = menu.querySelector("summary");
menu.addEventListener("click", event => {
  const link = event.target.closest("a");
  if (!link) return;
  menu.open = false;
  if (link.hash && link.pathname === location.pathname) {
    const target = document.getElementById(link.hash.slice(1));
    const heading = target?.querySelector("h2") || target;
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.open) {
    menu.open = false;
    menuButton.focus();
  }
});
document.addEventListener("click", event => {
  if (menu.open && !menu.contains(event.target)) menu.open = false;
});
const navLinks = new Map([...document.querySelectorAll(".mast-nav a")].map(link => [link.hash.slice(1), link]));
if ("IntersectionObserver" in window) {
  const wayfinding = new IntersectionObserver(entries => {
    const entered = entries.find(entry => entry.isIntersecting);
    if (!entered) return;
    for (const [id, link] of navLinks) {
      if (id === entered.target.id) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }, { rootMargin: "-31% 0px -60% 0px" });
  document.querySelectorAll("#inicio,#manifesto,#line-up,#ingressos,#redes").forEach(section => wayfinding.observe(section));
}

const intro = document.querySelector(".intro");
const stage = intro.querySelector(".intro-stage");
const switchArt = intro.querySelector(".graphic-switch");
const pauseArt = intro.querySelector(".graphic-pause");
const heroPortraits = [...intro.querySelectorAll(".intro-act")];
const portraitCredit = intro.querySelector(".portrait-credit");
let heroArtist = "jao";
let heroOnScreen = false;
let heroPaused = false;
let heroTimer = 0;
function scheduleHeroArtist() {
  if (!heroOnScreen || heroPaused || document.hidden || !canMove()) {
    clearTimeout(heroTimer);
    heroTimer = 0;
    return;
  }
  if (heroTimer) return;
  heroTimer = setTimeout(nextHeroArtist, 2000);
}
function nextHeroArtist() {
  clearTimeout(heroTimer);
  heroTimer = 0;
  heroArtist = heroArtist === "jao" ? "tove" : "jao";
  intro.dataset.art = heroArtist;
  portraitCredit.textContent = heroArtist === "jao" ? "Jão" : "Tove Lo";
  for (const portrait of heroPortraits) {
    const active = portrait.dataset.heroArtist === heroArtist;
    portrait.toggleAttribute("data-active", active);
    portrait.setAttribute("aria-hidden", String(!active));
  }
  scheduleHeroArtist();
}
switchArt.hidden = false;
pauseArt.hidden = !canMove() || !("IntersectionObserver" in window);
switchArt.addEventListener("click", nextHeroArtist);
pauseArt.addEventListener("click", () => {
  heroPaused = !heroPaused;
  pauseArt.setAttribute("aria-pressed", String(heroPaused));
  pauseArt.setAttribute("aria-label", heroPaused ? "Retomar alternância da abertura" : "Pausar alternância da abertura");
  pauseArt.textContent = heroPaused ? "▶" : "Ⅱ";
  scheduleHeroArtist();
});
if ("IntersectionObserver" in window) {
  const heroObserver = new IntersectionObserver(([entry]) => {
    heroOnScreen = entry.isIntersecting && entry.intersectionRatio >= .38;
    scheduleHeroArtist();
  }, { threshold: .38 });
  heroObserver.observe(stage);
}
function syncHeroPreference() {
  pauseArt.hidden = !canMove() || !("IntersectionObserver" in window);
  scheduleHeroArtist();
}
document.addEventListener("visibilitychange", scheduleHeroArtist);
reduced.addEventListener("change", syncHeroPreference);
reducedData.addEventListener("change", syncHeroPreference);
connection?.addEventListener?.("change", syncHeroPreference);

const movingSections = [...document.querySelectorAll(".manifest,.junction,.headliners,.lineup,.visit,.follow")];
const motion = { x: 0, y: 0, scroll: 0, targetX: 0, targetY: 0, duration: 1 };
let frame = 0;
let previous = 0;
let scrollDirty = false;

function paint(now) {
  frame = 0;
  if (!canMove() || document.hidden) return;
  const elapsed = previous ? Math.min(now - previous, 40) : 16;
  const blend = 1 - Math.exp(-elapsed / 125);
  const scrollTarget = intro.classList.contains("motion-enabled") ? clamp(window.scrollY / motion.duration) : 0;
  const targets = { x: motion.targetX, y: motion.targetY, scroll: scrollTarget };
  for (const [key, target] of Object.entries(targets)) {
    motion[key] += (target - motion[key]) * blend;
    if (Math.abs(motion[key] - target) < .002) motion[key] = target;
  }
  if (scrollDirty) {
    const height = window.innerHeight;
    const visible = movingSections.map(section => [section, section.getBoundingClientRect()]);
    for (const [section, { top, bottom }] of visible) {
      if (bottom >= 0 && top <= height) {
        section.style.setProperty("--section-travel", clamp((height - top) / height).toFixed(3));
      }
    }
    scrollDirty = false;
  }
  stage.style.setProperty("--x", motion.x.toFixed(4));
  stage.style.setProperty("--y", motion.y.toFixed(4));
  stage.style.setProperty("--travel", motion.scroll.toFixed(4));
  if (Object.entries(targets).some(([key, target]) => motion[key] !== target)) {
    previous = now;
    queuePaint();
  } else {
    previous = 0;
  }
}
function queuePaint() {
  if (canMove() && !frame && !document.hidden) frame = requestAnimationFrame(paint);
}
function measure() {
  motion.duration = Math.max(1, intro.offsetHeight - stage.offsetHeight);
  scrollDirty = true;
  queuePaint();
}
function syncMotion() {
  intro.classList.toggle("motion-enabled", canMove() && !compact.matches);
  if (canMove()) return measure();
  cancelAnimationFrame(frame);
  frame = 0;
  previous = 0;
  Object.assign(motion, { x: 0, y: 0, scroll: 0, targetX: 0, targetY: 0 });
  stage.removeAttribute("style");
  movingSections.forEach(section => section.style.removeProperty("--section-travel"));
}
let pointerBounds;
stage.addEventListener("pointerenter", () => { pointerBounds = stage.getBoundingClientRect(); });
stage.addEventListener("pointermove", event => {
  if (event.pointerType !== "mouse" || !finePointer.matches || !canMove()) return;
  const bounds = pointerBounds || stage.getBoundingClientRect();
  motion.targetX = clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, -1, 1);
  motion.targetY = clamp((event.clientY - bounds.top) / bounds.height * 2 - 1, -1, 1);
  queuePaint();
});
stage.addEventListener("pointerleave", () => {
  motion.targetX = 0;
  motion.targetY = 0;
  pointerBounds = null;
  queuePaint();
});
window.addEventListener("scroll", () => {
  pointerBounds = null;
  scrollDirty = true;
  queuePaint();
}, { passive: true });
window.addEventListener("resize", () => {
  pointerBounds = null;
  measure();
}, { passive: true });
document.addEventListener("visibilitychange", queuePaint);
for (const query of [reduced, reducedData, compact]) query.addEventListener("change", syncMotion);
connection?.addEventListener?.("change", syncMotion);
syncMotion();

const finaleScene = document.querySelector(".finale-scene");
const finaleAvatar = finaleScene.querySelector(".finale-avatar");
const finalePortrait = finaleAvatar.querySelector("img");
if (!finalePortrait.complete || !finalePortrait.naturalWidth) {
  finaleAvatar.classList.add("awaiting-portrait");
  finalePortrait.addEventListener("load", () => finaleAvatar.classList.remove("awaiting-portrait"), { once: true });
}
let finalePointer = null;
let finaleFrame = 0;

function queueFinale() {
  if (finaleFrame) return;
  finaleFrame = requestAnimationFrame(() => {
    finaleFrame = 0;
    let x = 0;
    let y = 0;
    if (finalePointer && canMove()) {
      const bounds = finaleScene.getBoundingClientRect();
      x = clamp(2 * (finalePointer[0] - bounds.left) / bounds.width - 1, -1, 1);
      y = clamp(2 * (finalePointer[1] - bounds.top) / bounds.height - 1, -1, 1);
    }
    finaleScene.style.setProperty("--finale-x", x.toFixed(3));
    finaleScene.style.setProperty("--finale-y", y.toFixed(3));
    finaleScene.dispatchEvent(new CustomEvent("poster-parallax", { detail: [x, y] }));
  });
}
finaleScene.addEventListener("pointermove", event => {
  if (event.pointerType !== "mouse" || !finePointer.matches || !canMove()) return;
  finalePointer = [event.clientX, event.clientY];
  queueFinale();
});
function resetFinale() {
  finalePointer = null;
  queueFinale();
}
finaleScene.addEventListener("pointerleave", resetFinale);
reduced.addEventListener("change", resetFinale);
reducedData.addEventListener("change", resetFinale);
connection?.addEventListener?.("change", resetFinale);

const film = document.querySelector(".festival-film video");
const filmPreference = document.querySelector(".video-loop");
let filmAuto = true;
let autoplayDenied = false;
let filmVisible = !("IntersectionObserver" in window);
function playFilm() {
  film.play().catch(error => {
    if (error.name === "NotAllowedError") autoplayDenied = true;
  });
}
filmPreference.hidden = false;
filmPreference.addEventListener("click", () => {
  filmAuto = !filmAuto;
  if (filmAuto) autoplayDenied = false;
  syncFilm();
});
function syncFilm() {
  const allowed = canMove();
  filmPreference.disabled = !allowed;
  filmPreference.setAttribute("aria-pressed", String(filmAuto && allowed));
  if (!filmAuto || !filmVisible || document.hidden || !allowed) film.pause();
  else if (!autoplayDenied && film.paused) playFilm();
}
if ("IntersectionObserver" in window) {
  const filmObserver = new IntersectionObserver(([entry]) => {
    filmVisible = entry.isIntersecting && entry.intersectionRatio >= .25;
    syncFilm();
  }, { threshold: .25 });
  filmObserver.observe(film);
}
film.querySelector("source").addEventListener("error", () => { filmPreference.hidden = true; });
document.addEventListener("visibilitychange", syncFilm);
reduced.addEventListener("change", syncFilm);
reducedData.addEventListener("change", syncFilm);
connection?.addEventListener?.("change", syncFilm);
syncFilm();

const artists = [...document.querySelectorAll(".artist-list [data-artist]")];
const artworks = document.getElementById("artes-aprovadas").content;
const cards = new Map([...artworks.querySelectorAll("[data-artist]")].map(entry => [entry.dataset.artist, entry.querySelector(".art")]));
const sheet = document.querySelector(".artist-sheet");
const sheetName = sheet.querySelector("#sheet-name");
const sheetOrigin = sheet.querySelector(".sheet-origin");
const sheetBio = sheet.querySelector(".sheet-bio");
const sheetLink = sheet.querySelector(".sheet-link");
const sheetArt = sheet.querySelector(".sheet-art");
const lineupPortrait = document.querySelector(".lineup-portrait");
const picture = lineupPortrait.querySelector(".lineup-picture");
const caption = lineupPortrait.querySelector("figcaption");
const lineupPause = document.querySelector(".lineup-pause");
const lineupMobile = matchMedia("(max-width: 640px)");
const canObserveLineup = "IntersectionObserver" in window;
let lineupIndex = artists.findIndex(entry => entry.dataset.artist === lineupPortrait.dataset.preview);
let lineupVisible = false;
let lineupPaused = false;
let lineupTimer = 0;
let previewRequest = 0;
let opener = null;
let fades = [];

const canRotateLineup = () => canObserveLineup && lineupMobile.matches && canMove() && artists.length > 1;
const shouldRotateLineup = () => canRotateLineup() && lineupVisible && !lineupPaused &&
  !document.hidden && !sheet.open && !document.activeElement?.matches(".artist-list a:focus-visible");

function clearLineupTimer() {
  clearTimeout(lineupTimer);
  lineupTimer = 0;
}

function scheduleLineup() {
  lineupPause.hidden = !canRotateLineup();
  if (!shouldRotateLineup()) {
    clearLineupTimer();
    return;
  }
  if (lineupTimer) return;
  const nextIndex = (lineupIndex + 1) % artists.length;
  const entry = artists[nextIndex];
  const ready = loadPortrait(entry);
  const timer = setTimeout(async () => {
    if (shouldRotateLineup()) {
      lineupIndex = nextIndex;
      await usePortrait(entry, entry.querySelector("a"), { timer, ready });
    }
    if (lineupTimer !== timer) return;
    lineupTimer = 0;
    scheduleLineup();
  }, 2000);
  lineupTimer = timer;
}

lineupPause.addEventListener("click", () => {
  lineupPaused = !lineupPaused;
  lineupPause.setAttribute("aria-pressed", String(lineupPaused));
  lineupPause.firstElementChild.textContent = lineupPaused ? "▶" : "Ⅱ";
  scheduleLineup();
});
if (canObserveLineup) {
  const lineupObserver = new IntersectionObserver(([entry]) => {
    lineupVisible = entry.isIntersecting && entry.intersectionRatio >= .35;
    scheduleLineup();
  }, { threshold: .35 });
  lineupObserver.observe(lineupPortrait);
}
for (const preference of [lineupMobile, reduced, reducedData, connection]) {
  preference?.addEventListener?.("change", scheduleLineup);
}
document.addEventListener("visibilitychange", scheduleLineup);
scheduleLineup();

async function loadPortrait(entry) {
  const original = cards.get(entry.dataset.artist)?.querySelector("img[src], image[href]");
  if (!original) return;
  const portrait = new Image();
  portrait.alt = "";
  portrait.src = original.getAttribute("src") || original.getAttribute("href");
  try { await portrait.decode(); } catch { return; }
  return portrait;
}

async function usePortrait(entry, link, rotation) {
  const request = ++previewRequest;
  if (!rotation) {
    lineupIndex = artists.indexOf(entry);
    clearLineupTimer();
  }
  const isCurrent = lineupPortrait.dataset.preview === entry.dataset.artist;
  const portrait = isCurrent ? null : await (rotation?.ready ?? loadPortrait(entry));
  if (request !== previewRequest) return;
  if (rotation && (lineupTimer !== rotation.timer || !shouldRotateLineup())) return;
  if (!rotation) scheduleLineup();
  if (!portrait) return;
  const outgoing = [...picture.children]
    .map(image => ({ image, opacity: Number(getComputedStyle(image).opacity) }))
    .sort((a, b) => b.opacity - a.opacity)[0];
  fades.forEach(animation => animation.cancel());
  fades = [];
  lineupPortrait.dataset.preview = entry.dataset.artist;
  caption.textContent = link.textContent;
  if (!outgoing || !canMove() || !portrait.animate) {
    picture.replaceChildren(portrait);
    return;
  }
  picture.replaceChildren(outgoing.image, portrait);
  const options = { duration: 540, easing: "cubic-bezier(.37,0,.63,1)", fill: "both" };
  const leave = outgoing.image.animate([{ opacity: outgoing.opacity }, { opacity: 0 }], options);
  const arrive = portrait.animate([{ opacity: 0 }, { opacity: 1 }], options);
  fades = [leave, arrive];
  Promise.all(fades.map(animation => animation.finished)).then(() => {
    if (fades.includes(arrive)) {
      picture.replaceChildren(portrait);
      fades.forEach(animation => animation.cancel());
      fades = [];
    }
  }).catch(() => {
    // Uma troca mais recente assume as camadas que ainda estão visíveis.
  });
}
function showArtist(entry, link, card, trigger = link) {
  opener = trigger;
  sheetName.textContent = link.textContent;
  sheetOrigin.textContent = entry.dataset.origin;
  sheetBio.textContent = entry.querySelector("p").textContent;
  sheetLink.href = link.href;
  sheetLink.querySelector(".sheet-link-label").textContent = entry.dataset.postLabel || "Ver anúncio oficial";
  const art = card.cloneNode(true);
  art.querySelectorAll("img").forEach(img => { img.loading = "eager"; });
  sheetArt.replaceChildren(art);
  sheet.showModal();
  root.classList.add("sheet-open");
  scheduleLineup();
}
const hasArtistDialog = typeof sheet.showModal === "function";
for (const entry of artists) {
  const link = entry.querySelector("a");
  const card = cards.get(entry.dataset.artist);
  link.addEventListener("focus", () => {
    usePortrait(entry, link);
    scheduleLineup();
  });
  link.addEventListener("blur", () => queueMicrotask(scheduleLineup));
  link.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse" && finePointer.matches) usePortrait(entry, link);
  });
  if (!hasArtistDialog || !card) continue;
  link.setAttribute("aria-haspopup", "dialog");
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (lineupMobile.matches) usePortrait(entry, link);
    showArtist(entry, link, card);
  });
}
sheet.addEventListener("click", event => {
  if (event.target !== sheet) return;
  const bounds = sheet.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) sheet.close();
});
sheet.addEventListener("close", () => {
  root.classList.remove("sheet-open");
  opener?.focus({ preventScroll: true });
  scheduleLineup();
});
for (const work of document.querySelectorAll(".headline-work")) {
  const surface = work.querySelector(".work-stage");
  const control = work.querySelector(".work-switch");
  const title = work.querySelector("[data-open-artist]");
  const entry = artists.find(row => row.dataset.artist === work.dataset.work);
  const card = cards.get(work.dataset.work);
  if (entry && card && hasArtistDialog) {
    const announcement = entry.querySelector("a");
    title.setAttribute("aria-haspopup", "dialog");
    title.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      showArtist(entry, announcement, card, title);
    });
  }
  control.hidden = false;
  control.addEventListener("click", () => {
    const lit = work.toggleAttribute("data-lit");
    control.setAttribute("aria-pressed", String(lit));
    surface.dispatchEvent(new Event("poster-palette"));
  });
  let position = null;
  let workFrame = 0;
  let coords = [0, 0];
  function requestWorkPaint() {
    if (workFrame) return;
    workFrame = requestAnimationFrame(() => {
      workFrame = 0;
      surface.style.setProperty("--work-x", coords[0].toFixed(3));
      surface.style.setProperty("--work-y", coords[1].toFixed(3));
      surface.dispatchEvent(new CustomEvent("poster-parallax", { detail: coords }));
    });
  }
  surface.addEventListener("pointerenter", () => { position = surface.getBoundingClientRect(); });
  surface.addEventListener("pointermove", event => {
    if (!canMove() || !finePointer.matches || event.pointerType !== "mouse" || !position) return;
    coords = [clamp(2 * (event.clientX - position.left) / position.width - 1,-1,1),
      clamp(2 * (event.clientY - position.top) / position.height - 1,-1,1)];
    requestWorkPaint();
  });
  surface.addEventListener("pointerleave", () => {
    coords = [0, 0];
    position = null;
    requestWorkPaint();
  });
}

if ("IntersectionObserver" in window && "WebGL2RenderingContext" in window) {
  const targets = document.querySelectorAll(".headline-works, [data-volume]");
  const inRange = new Set();
  let volumeRequested = false;
  const loadVolumes = () => {
    if (volumeRequested || !inRange.size || !canMove()) return;
    volumeRequested = true;
    const script = document.createElement("script");
    script.src = "assets/marca/formas-3d.js?v=5";
    document.head.append(script);
    volumeObserver.disconnect();
  };
  const volumeObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) inRange.add(entry.target);
      else inRange.delete(entry.target);
    }
    loadVolumes();
  }, { rootMargin: "380px 0px" });
  targets.forEach(target => volumeObserver.observe(target));
  reduced.addEventListener("change", loadVolumes);
  reducedData.addEventListener("change", loadVolumes);
  connection?.addEventListener?.("change", loadVolumes);
}
