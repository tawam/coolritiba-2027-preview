(() => {
  const poster = document.querySelector(".hero");
  const art = poster?.querySelector(".hero__art");
  if (!art) return;

  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const mouse = window.matchMedia("(hover: hover) and (pointer: fine)");
  let x = 0;
  let y = 0;
  let frame = 0;
  let visible = true;

  function paint() {
    frame = 0;
    if (!motion.matches || !visible) return;
    const bounds = poster.getBoundingClientRect();
    const scroll = Math.max(0, Math.min(1, -bounds.top / Math.max(1, bounds.height)));
    art.style.setProperty("--front-x", x * 19 + "px");
    art.style.setProperty("--front-y", y * 11 + scroll * 56 + "px");
    art.style.setProperty("--back-x", x * -27 + "px");
    art.style.setProperty("--back-y", y * -16 - scroll * 46 + "px");
  }
  function queuePaint() {
    if (!frame && motion.matches && visible) frame = requestAnimationFrame(paint);
  }
  poster.addEventListener("pointermove", event => {
    if (!motion.matches || !mouse.matches || event.pointerType === "touch") return;
    const bounds = poster.getBoundingClientRect();
    x = (event.clientX - bounds.left) / bounds.width * 2 - 1;
    y = (event.clientY - bounds.top) / bounds.height * 2 - 1;
    queuePaint();
  }, {passive: true});
  poster.addEventListener("pointerleave", () => { x = y = 0; queuePaint(); });
  window.addEventListener("scroll", queuePaint, {passive: true});
  motion.addEventListener("change", () => { x = y = 0; queuePaint(); });
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) queuePaint();
    });
    observer.observe(poster);
  }
  queuePaint();
})();
