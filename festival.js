const castNames = document.querySelector("#cast-names");
const cards = [...castNames.children];
const covers = document.querySelector("#covers");
const posterTemplate = document.querySelector("#featured-poster");
const posts = document.querySelector("#posts");
const sheet = document.querySelector("#artist-dialog");
const palette = document.querySelector(".tones");
const menu = document.querySelector(".mobile-menu");
let opener = null;

function showArtist(card, trigger) {
  opener = trigger;
  const source = card.querySelector(".artist-source");
  sheet.querySelector("#dialog-name").textContent = source.textContent;
  sheet.querySelector(".dialog__poster").src = card.dataset.image;
  sheet.querySelector(".dialog__genre").textContent = [card.dataset.style, card.dataset.origin].filter(Boolean).join(" • ");
  sheet.querySelector(".dialog__text").textContent = card.querySelector(".artist-copy").textContent;
  const sourceLink = sheet.querySelector(".dialog__link");
  sourceLink.href = source.href;
  sourceLink.firstChild.textContent = (card.dataset.sourceLabel || "Ver anúncio oficial") + " ";
  const pressLink = sheet.querySelector(".dialog__press");
  pressLink.hidden = !card.dataset.press;
  if (card.dataset.press) pressLink.href = card.dataset.press;
  else pressLink.removeAttribute("href");
  sheet.showModal();
  document.documentElement.classList.add("sheet-open");
  sheet.querySelector(".dialog__close").focus();
}

function openFrom(card, trigger) {
  if (typeof sheet.showModal !== "function" || !card.dataset.image || !card.querySelector(".artist-copy")) return;
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showArtist(card, trigger);
  });
}

function featureArtist(card, source) {
  const fragment = posterTemplate.content.cloneNode(true);
  const poster = fragment.querySelector(".poster");
  poster.href = source.href;
  poster.setAttribute("aria-label", "Conheça " + source.textContent);
  fragment.querySelector("h3").textContent = source.textContent;
  if (source.textContent.length > 10) poster.classList.add("poster--long");
  fragment.querySelector("img").src = card.dataset.image;
  openFrom(card, poster);
  covers.append(fragment);
}

function addPost(card, source) {
  const name = source.textContent;
  const officialPost = /^https:\/\/(?:www\.)?instagram\.com\/(?:p|reel)\//i.test(source.href);
  const announcement = document.createElement("a");
  announcement.href = officialPost ? source.href : "https://www.instagram.com/festivalcoolritiba/";
  announcement.target = "_blank";
  announcement.rel = "noopener noreferrer";
  announcement.setAttribute("aria-label", officialPost ? "Ver anúncio de " + name + " no Instagram" : name + " — abrir o perfil oficial do festival no Instagram");
  const image = document.createElement("img");
  image.src = card.dataset.image;
  image.alt = "";
  image.loading = "lazy";
  const label = document.createElement("span");
  const kicker = document.createElement("small");
  kicker.textContent = officialPost ? "Anúncio do festival" : "Perfil oficial do festival";
  const title = document.createElement("strong");
  title.textContent = name;
  label.append(kicker, title);
  const arrow = document.createElement("span");
  arrow.className = "post-arrow";
  arrow.textContent = "↗";
  arrow.setAttribute("aria-hidden", "true");
  announcement.append(image, label, arrow);
  posts.append(announcement);
}

covers.querySelector("noscript")?.remove();
castNames.classList.toggle("cast-names--many", cards.length > 4);
for (const card of cards) {
  const source = card.querySelector(".artist-source");
  if (!source.href || !card.dataset.image) continue;
  featureArtist(card, source);
  addPost(card, source);
  if (card.querySelector(".artist-copy")) source.setAttribute("aria-label", "Ver a ficha de " + source.textContent);
  openFrom(card, source);
}

// The poster reflows with each new announcement. Mark only neighbours that
// genuinely share a line, so separators cannot be stranded on small screens.
function separateCastNames() {
  let previous = null;
  for (const card of cards) {
    const bounds = card.getBoundingClientRect();
    const sharesRow = previous !== null && Math.abs(bounds.top - previous.top) < 2;
    card.classList.toggle("shares-row", sharesRow);
    if (sharesRow) {
      card.style.setProperty("--half-gap", (bounds.left - previous.right) / 2 + "px");
    }
    previous = bounds;
  }
}
separateCastNames();
document.fonts.ready.then(separateCastNames);
if ("ResizeObserver" in window) {
  new ResizeObserver(separateCastNames).observe(castNames);
} else {
  window.addEventListener("resize", separateCastNames);
}

sheet.querySelector(".dialog__close").addEventListener("click", () => sheet.close());
sheet.addEventListener("click", (event) => {
  if (event.target !== sheet) return;
  const box = sheet.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) sheet.close();
});
sheet.addEventListener("close", () => {
  document.documentElement.classList.remove("sheet-open");
  opener?.focus({preventScroll:true});
});

palette.hidden = false;
palette.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-tone]");
  if (!button) return;
  document.querySelector(".hero").dataset.tone = button.dataset.tone;
  for (const option of palette.querySelectorAll("button")) {
    option.setAttribute("aria-pressed", String(option === button));
  }
});

menu.addEventListener("click", (event) => {
  if (event.target.closest("a")) menu.open = false;
});
document.addEventListener("click", (event) => {
  if (menu.open && !menu.contains(event.target)) menu.open = false;
});
menu.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.open) {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});

const ticker = document.querySelector(".ticker");
const tickerControl = ticker.querySelector(".ticker__pause");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
ticker.classList.add("can-animate");
function syncTicker() {
  tickerControl.hidden = reducedMotion.matches;
}
tickerControl.addEventListener("click", () => {
  const paused = ticker.classList.toggle("is-paused");
  const label = paused ? "Retomar faixa animada" : "Pausar faixa animada";
  tickerControl.setAttribute("aria-label", label);
  tickerControl.title = label;
  tickerControl.firstElementChild.textContent = paused ? "▶" : "Ⅱ";
});
syncTicker();
reducedMotion.addEventListener("change", syncTicker);

const venuePlayer = document.querySelector("#pedreira-player");
const playerControl = document.querySelector(".opening__play");
const opening = document.querySelector(".opening");
const navBar = document.querySelector(".top");
const reducedData = window.matchMedia("(prefers-reduced-data: reduce)");
const connection = navigator.connection;
let venueInView = false;
let pausedByVisitor = false;
let pauseFromPage = false;
let autoPlayPending = false;
let autoPlayDenied = false;

function conserveData() {
  return reducedData.matches || connection?.saveData || ["slow-2g", "2g"].includes(connection?.effectiveType);
}

function syncVenuePlayback() {
  if (document.hidden || !venueInView) {
    pauseVenueFromPage();
    return;
  }
  if (venuePlayer.hidden || !venuePlayer.paused || autoPlayPending || autoPlayDenied ||
      pausedByVisitor || reducedMotion.matches || conserveData()) return;
  autoPlayPending = true;
  venuePlayer.play()
    .catch(error => { autoPlayDenied = error.name === "NotAllowedError"; })
    .finally(() => { autoPlayPending = false; });
}
function pauseVenueFromPage() {
  if (venuePlayer.paused) return;
  pauseFromPage = true;
  venuePlayer.pause();
}
function syncVenuePreferences() {
  if (reducedMotion.matches || conserveData()) pauseVenueFromPage();
  else syncVenuePlayback();
}
function showVenuePoster() {
  venuePlayer.hidden = true;
  playerControl.hidden = true;
}
function syncPlayerControl() {
  const playing = !venuePlayer.paused;
  const label = playing ? "Pausar vídeo de abertura" : "Reproduzir vídeo de abertura";
  playerControl.title = label;
  playerControl.setAttribute("aria-label", label);
  playerControl.dataset.state = playing ? "playing" : "paused";
  playerControl.querySelector("use").setAttribute("href", playing ? "#icon-pause" : "#icon-play");
}
playerControl.hidden = false;
syncPlayerControl();
playerControl.addEventListener("click", () => {
  if (!venuePlayer.paused) {
    pausedByVisitor = true;
    venuePlayer.pause();
  } else {
    pausedByVisitor = false;
    venuePlayer.play().catch(syncPlayerControl);
  }
});
venuePlayer.addEventListener("error", showVenuePoster);
venuePlayer.querySelector("source").addEventListener("error", showVenuePoster);
venuePlayer.addEventListener("play", () => {
  pausedByVisitor = false;
  autoPlayDenied = false;
  syncPlayerControl();
});
venuePlayer.addEventListener("pause", () => {
  if (!pauseFromPage && !venuePlayer.ended) pausedByVisitor = true;
  pauseFromPage = false;
  syncPlayerControl();
});
if ("IntersectionObserver" in window) {
  const visibility = new IntersectionObserver(([entry]) => {
    venueInView = entry.isIntersecting && entry.intersectionRatio >= .18;
    syncVenuePlayback();
  }, { threshold: .18 });
  visibility.observe(venuePlayer);
}
reducedMotion.addEventListener("change", syncVenuePreferences);
reducedData.addEventListener("change", syncVenuePreferences);
connection?.addEventListener("change", syncVenuePreferences);
document.addEventListener("visibilitychange", syncVenuePlayback);

function syncFixedNav() {
  const afterOpening = opening.getBoundingClientRect().bottom <= 1;
  navBar.classList.toggle("top--visible", afterOpening);
  navBar.inert = !afterOpening;
  if (!afterOpening) {
    menu.open = false;
    if (navBar.contains(document.activeElement)) opening.focus({preventScroll: true});
  }
}
syncFixedNav();
if ("IntersectionObserver" in window) {
  new IntersectionObserver(syncFixedNav, {rootMargin: "-1px 0px 0px 0px"}).observe(opening);
} else {
  window.addEventListener("scroll", syncFixedNav, {passive: true});
}
window.addEventListener("resize", syncFixedNav, {passive: true});
