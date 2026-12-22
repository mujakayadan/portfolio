import { scenes } from "./scenes";

const canvas = document.getElementById("passage");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let frame = 0;
function play() {
  if (
    !(canvas instanceof HTMLCanvasElement) ||
    reduced.matches ||
    document.querySelector("#boot[open]")
  )
    return;
  const scene =
    scenes[document.documentElement.dataset.page as keyof typeof scenes] ?? scenes.portfolio;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  cancelAnimationFrame(frame);
  const scale = Math.min(devicePixelRatio, 1600 / Math.max(innerWidth, innerHeight));
  canvas.width = Math.round(innerWidth * scale);
  canvas.height = Math.round(innerHeight * scale);
  const w = canvas.width,
    h = canvas.height;
  const unit = Math.min(w, h) / 1000;
  const origin = performance.now();
  function draw(now: number) {
    const t = Math.max(0, (now - origin) / 900);
    if (t >= 1 || reduced.matches) {
      clear();
      return;
    }
    if (!ctx || !(canvas instanceof HTMLCanvasElement)) return;
    ctx.setTransform(unit, 0, 0, unit, w / 2, h / 2);
    ctx.save();
    scene(ctx, t);
    ctx.restore();
    frame = requestAnimationFrame(draw);
  }
  draw(origin);
}
function clear() {
  cancelAnimationFrame(frame);
  if (canvas instanceof HTMLCanvasElement) {
    canvas.width = 1;
    canvas.height = 1;
  }
}
window.addEventListener("pagehide", clear);
window.addEventListener("muja:arrive", play);
if (document.documentElement.dataset.arriving) play();
// Older engines can still show the destination as it comes into view.
if (
  !("onpagereveal" in window) &&
  !document.documentElement.hasAttribute("data-reading") &&
  canvas &&
  !reduced.matches &&
  document.referrer &&
  new URL(document.referrer).origin === location.origin &&
  !document.querySelector("#boot[open]")
) {
  play();
  canvas.animate(
    [
      { opacity: 1, zIndex: 60 },
      { opacity: 1, zIndex: 60, offset: 0.35 },
      { opacity: 0, zIndex: 60 },
    ],
    { duration: 780 },
  );
}

// For long jumps inside the portfolio keep the masthead still, and move only
// the page under it. Leave modified clicks, deep links and other sites alone.
if (document.documentElement.dataset.page === "portfolio") {
  document.addEventListener("click", (e) => {
    if (
      reduced.matches ||
      !document.startViewTransition ||
      e.defaultPrevented ||
      e.button !== 0 ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.shiftKey ||
      !(e.target instanceof Element)
    )
      return;
    const anchor = e.target.closest<HTMLAnchorElement>("a[href]");
    if (
      !anchor ||
      anchor.target ||
      anchor.hasAttribute("download") ||
      anchor.origin !== location.origin ||
      anchor.pathname !== location.pathname ||
      anchor.search !== location.search ||
      !anchor.hash
    )
      return;
    const section = document.getElementById(anchor.hash.slice(1));
    if (!section?.matches(".studio > section")) return;
    const root = document.documentElement;
    if (root.dataset.jump || root.dataset.arriving) return;
    e.preventDefault();
    root.dataset.jump = section.getBoundingClientRect().top < 0 ? "up" : "down";
    const jump = () => {
      if (location.hash !== anchor.hash) location.hash = anchor.hash;
      section.scrollIntoView({ behavior: "instant" });
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
    };
    const transition = document.startViewTransition(jump);
    transition.finished.finally(() => {
      delete root.dataset.jump;
    });
  });
}
