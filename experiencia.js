const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const reducedData = matchMedia("(prefers-reduced-data: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const compact = matchMedia("(max-height: 530px) and (min-aspect-ratio: 1/1)");
const connection = navigator.connection;
const canMove = () => !reduced.matches && !reducedData.matches && !connection?.saveData;
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));

async function readyPortraitIndex(slides, start, step = 1) {
  const count = slides.length;
  for (let offset = 0; offset < count; offset++) {
    const index = ((start + offset * step) % count + count) % count;
    const portrait = slides[index].querySelector("img");
    if (!portrait) continue;
    portrait.loading = "eager";
    try { await portrait.decode(); } catch { continue; }
    if (portrait.naturalWidth) return index;
  }
  return -1;
}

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
let heroIndex = heroPortraits.findIndex(portrait => portrait.hasAttribute("data-active"));
let heroPending = null;
let heroOnScreen = false;
let heroPaused = false;
let heroTimer = 0;
const canRotateHero = () => heroOnScreen && !heroPaused && !document.hidden && canMove();
function scheduleHeroArtist() {
  if (!canRotateHero()) {
    clearTimeout(heroTimer);
    heroTimer = 0;
    return;
  }
  if (heroTimer || heroPending) return;
  heroTimer = setTimeout(nextHeroArtist, 2000);
}
function nextHeroArtist(event) {
  changeHero((heroPending?.index ?? heroIndex) + 1, Boolean(event));
}
async function changeHero(index, force = false) {
  clearTimeout(heroTimer);
  heroTimer = 0;
  const next = { index };
  heroPending = next;
  const readyIndex = await readyPortraitIndex(heroPortraits, index);
  if (heroPending !== next) return;
  heroPending = null;
  if (readyIndex !== -1 && (force || canRotateHero())) {
    heroIndex = readyIndex;
    const current = heroPortraits[heroIndex];
    intro.dataset.art = current.dataset.heroArtist;
    portraitCredit.textContent = current.dataset.heroName;
    for (const portrait of heroPortraits) {
      const active = portrait === current;
      portrait.toggleAttribute("data-active", active);
      portrait.setAttribute("aria-hidden", String(!active));
    }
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
changeHero(heroIndex, true);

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

const artworks = document.getElementById("artes-aprovadas").content;
const cards = new Map([...artworks.querySelectorAll("[data-artist]")].map(entry => [entry.dataset.artist, entry.querySelector(".art")]));
const artists = [...document.querySelectorAll(".artist-list [data-artist]")].map(row => {
  const name = row.firstElementChild;
  const key = row.dataset.artist;
  const art = cards.get(key);
  const source = art?.querySelector("img[src], image[href]");
  return {
    name: name.dataset.name || name.textContent.trim(),
    control: name,
    key,
    art,
    source: source?.getAttribute("src") || source?.getAttribute("href") || `assets/atracoes/${key}-r01.webp`,
    date: row.closest(".lineup-day").querySelector("h3").textContent.trim(),
    origin: row.dataset.origin,
    bio: row.querySelector("p")?.textContent,
    url: name.href,
    linkLabel: row.dataset.postLabel
  };
});
const artistByKey = new Map(artists.map(artist => [artist.key, artist]));
const sheet = document.querySelector(".artist-sheet");
const sheetName = sheet.querySelector("#sheet-name");
const sheetOrigin = sheet.querySelector(".sheet-origin");
const sheetDate = sheet.querySelector(".sheet-date");
const sheetBio = sheet.querySelector(".sheet-bio");
const sheetLink = sheet.querySelector(".sheet-link");
const programUrl = sheetLink.href;
const sheetArt = sheet.querySelector(".sheet-art");
const lineupPortrait = document.querySelector(".lineup-portrait");
const picture = lineupPortrait.querySelector(".lineup-picture");
const caption = lineupPortrait.querySelector("figcaption");
const lineupPause = document.querySelector(".lineup-pause");
const lineupMobile = matchMedia("(max-width: 640px)");
const canObserveLineup = "IntersectionObserver" in window;
let lineupIndex = artists.findIndex(artist => artist.key === lineupPortrait.dataset.preview);
let lineupVisible = false;
let lineupPaused = false;
let lineupTimer = 0;
let previewRequest = 0;
let opener = null;
let fades = [];

const canRotateLineup = () => canObserveLineup && lineupMobile.matches && canMove() && artists.length > 1;
const shouldRotateLineup = () => canRotateLineup() && lineupVisible && !lineupPaused &&
  !document.hidden && !sheet.open && !document.activeElement?.matches(".artist-list :focus-visible");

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
  const artist = artists[nextIndex];
  const ready = loadPortrait(artist);
  const timer = setTimeout(async () => {
    if (shouldRotateLineup()) {
      lineupIndex = nextIndex;
      await usePortrait(artist, { timer, ready });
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

async function loadPortrait(artist) {
  const portrait = new Image();
  portrait.alt = "";
  portrait.src = artist.source;
  try { await portrait.decode(); } catch { return; }
  return portrait;
}

async function usePortrait(artist, rotation) {
  const request = ++previewRequest;
  if (!rotation) {
    lineupIndex = artists.indexOf(artist);
    clearLineupTimer();
  }
  const isCurrent = lineupPortrait.dataset.preview === artist.key;
  if (isCurrent) {
    if (!rotation) scheduleLineup();
    return;
  }
  const portrait = await (rotation?.ready ?? loadPortrait(artist));
  if (request !== previewRequest) return;
  if (rotation && (lineupTimer !== rotation.timer || !shouldRotateLineup())) return;
  if (!rotation) scheduleLineup();
  const outgoing = [...picture.children]
    .map(image => ({ image, opacity: Number(getComputedStyle(image).opacity) }))
    .sort((a, b) => b.opacity - a.opacity)[0];
  fades.forEach(animation => animation.cancel());
  fades = [];
  lineupPortrait.dataset.preview = artist.key;
  caption.textContent = artist.name;
  if (!portrait) {
    picture.replaceChildren();
    return;
  }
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
function showArtist(artist, trigger) {
  opener = trigger;
  sheetName.textContent = artist.name;
  sheetDate.textContent = `${artist.date} · Horário a anunciar`;
  sheetOrigin.textContent = artist.origin || "";
  sheetOrigin.hidden = !artist.origin;
  sheetBio.textContent = artist.bio || "";
  sheetBio.hidden = !artist.bio;
  sheetLink.href = artist.url || programUrl;
  sheetLink.querySelector(".sheet-link-label").textContent = artist.linkLabel ||
    (artist.url ? "Ver anúncio oficial" : "Ver programação oficial");
  const art = artist.art?.cloneNode(true) || document.createElement("div");
  if (!artist.art) {
    art.className = "sheet-portrait";
    const img = document.createElement("img");
    img.alt = "";
    img.src = artist.source;
    img.addEventListener("error", () => { img.hidden = true; }, { once: true });
    art.append(img);
  }
  art.querySelectorAll("img").forEach(img => { img.loading = "eager"; });
  sheetArt.replaceChildren(art);
  sheet.showModal();
  root.classList.add("sheet-open");
  scheduleLineup();
}
const hasArtistDialog = typeof sheet.showModal === "function";
for (const artist of artists) {
  const label = artist.control;
  let control = label;
  if (hasArtistDialog) {
    control = document.createElement("button");
    control.type = "button";
    control.setAttribute("aria-haspopup", "dialog");
    const arrow = document.createElement("span");
    arrow.className = "icon-arrow";
    arrow.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.append(...label.childNodes);
    control.append(text, arrow);
    label.replaceWith(control);
    control.addEventListener("click", () => {
      usePortrait(artist);
      showArtist(artist, control);
    });
  }
  control.addEventListener("focus", () => usePortrait(artist));
  control.addEventListener("blur", () => queueMicrotask(scheduleLineup));
  control.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse" && finePointer.matches) usePortrait(artist);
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
const headlineArt = document.querySelector("#headliners-art");
const headlineWorks = [...headlineArt.querySelectorAll(".headline-work")];
for (const work of headlineWorks) {
  const title = work.querySelector("[data-open-artist]");
  const artist = artistByKey.get(work.dataset.work);
  if (title && artist && hasArtistDialog) {
    title.setAttribute("aria-haspopup", "dialog");
    title.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      showArtist(artist, title);
    });
  }
}
for (const surface of document.querySelectorAll(".work-stage, .junction-live")) {
  let position = null;
  let workFrame = 0;
  let coords = [0, 0];
  function requestWorkPaint() {
    if (workFrame) return;
    workFrame = requestAnimationFrame(() => {
      workFrame = 0;
      surface.style.setProperty("--work-x", coords[0].toFixed(3));
      surface.style.setProperty("--work-y", coords[1].toFixed(3));
    });
  }
  surface.addEventListener("pointerenter", () => { position = surface.getBoundingClientRect(); });
  surface.addEventListener("pointermove", event => {
    if (!canMove() || !finePointer.matches || event.pointerType !== "mouse") return;
    position ??= surface.getBoundingClientRect();
    coords = [clamp(2 * (event.clientX - position.left) / position.width - 1,-1,1),
      clamp(2 * (event.clientY - position.top) / position.height - 1,-1,1)];
    requestWorkPaint();
  });
  function resetWorkPointer() {
    coords = [0, 0];
    position = null;
    requestWorkPaint();
  }
  surface.addEventListener("pointerleave", resetWorkPointer);
  for (const preference of [reduced, reducedData, connection]) {
    preference?.addEventListener?.("change", resetWorkPointer);
  }
}

if (headlineWorks.length > 1) {
  const controls = document.querySelector(".headliners-controls");
  const previous = controls.querySelector(".headliners-prev");
  const next = controls.querySelector(".headliners-next");
  const pause = controls.querySelector(".headliners-pause");
  const status = controls.querySelector('[role="status"]');
  const canObserve = "IntersectionObserver" in window;
  let current = 0;
  let visible = false;
  let paused = false;
  let timer = 0;
  let pendingChange = null;

  function selectHeadline(index, trigger) {
    if (headlineArt.hasAttribute("data-carousel")) headlineArt.toggleAttribute("data-motion", canMove());
    current = index;
    headlineWorks.forEach((work, position) => {
      const active = position === current;
      work.toggleAttribute("data-current", active);
      work.inert = !active;
      if (active) work.removeAttribute("aria-hidden");
      else work.setAttribute("aria-hidden", "true");
    });
    if (trigger) {
      const artist = headlineWorks[current].querySelector("h3").textContent.trim();
      status.textContent = `${artist}, ${current + 1} de ${headlineWorks.length}`;
    }
  }

  function shouldRotateHeadlines() {
    return canObserve && canMove() && visible && !paused && !document.hidden &&
      !sheet.open && !headlineArt.contains(document.activeElement);
  }

  function scheduleHeadlines() {
    clearTimeout(timer);
    if (pendingChange || !shouldRotateHeadlines()) return;
    timer = setTimeout(() => {
      if (shouldRotateHeadlines()) changeHeadline(current + 1);
    }, 6000);
  }

  async function changeHeadline(index, trigger, step = 1, initial = false) {
    clearTimeout(timer);
    const change = { index, manual: Boolean(trigger) };
    pendingChange = change;
    if (trigger && headlineArt.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    const readyIndex = await readyPortraitIndex(headlineWorks, index, step);
    if (pendingChange !== change) return;
    pendingChange = null;
    if (readyIndex !== -1 && !headlineArt.contains(document.activeElement) && (initial || trigger || shouldRotateHeadlines())) {
      selectHeadline(readyIndex, trigger);
    }
    scheduleHeadlines();
  }

  function updateHeadlinePreferences() {
    if (!canMove()) headlineArt.removeAttribute("data-motion");
    pause.hidden = !canObserve || !canMove();
    scheduleHeadlines();
  }

  for (const [control, step] of [[previous, -1], [next, 1]]) {
    control.addEventListener("click", () => {
      const start = pendingChange?.manual ? pendingChange.index : current;
      changeHeadline(start + step, control, step);
    });
  }
  pause.addEventListener("click", () => {
    paused = !paused;
    pause.textContent = paused ? "Retomar" : "Pausar";
    scheduleHeadlines();
  });
  if (canObserve) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .5;
      scheduleHeadlines();
    }, { threshold: .5 });
    observer.observe(headlineArt);
  }
  headlineArt.addEventListener("focusin", scheduleHeadlines);
  headlineArt.addEventListener("focusout", () => queueMicrotask(scheduleHeadlines));
  sheet.addEventListener("close", scheduleHeadlines);
  document.addEventListener("visibilitychange", scheduleHeadlines);
  for (const preference of [reduced, reducedData, connection]) {
    preference?.addEventListener?.("change", updateHeadlinePreferences);
  }
  selectHeadline(current);
  headlineArt.setAttribute("data-carousel", "");
  controls.hidden = false;
  changeHeadline(current, null, 1, true);
  updateHeadlinePreferences();
}
