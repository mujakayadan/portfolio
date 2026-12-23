import { REVEAL_MS } from "./sequence";

// The screen and the name are sampled in CSS pixels so the handoff follows
// the active fonts, line wrapping and viewport, including on replay.
type Point = { x: number; y: number };
const ease = (x: number) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

function titlePoints(title: HTMLElement) {
  const rect = title.getBoundingClientRect();
  const mask = document.createElement("canvas");
  mask.width = Math.ceil(rect.width) + 12;
  mask.height = Math.ceil(rect.height) + 12;
  const pen = mask.getContext("2d", { willReadFrequently: true });
  if (!pen) return [];
  const style = getComputedStyle(title);
  pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const metrics = pen.measureText("Mg");
  const offset = (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const label = node.textContent ?? "";
    for (let i = 0; i < label.length; i++) {
      if (!label[i].trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const box = range.getBoundingClientRect();
      pen.fillText(
        label[i],
        box.left - rect.left + 6,
        box.top - rect.top + 6 + box.height / 2 + offset,
      );
    }
  }
  const pixels = pen.getImageData(0, 0, mask.width, mask.height).data;
  const points: Point[] = [];
  const step = Math.max(2, Math.round(Number.parseFloat(style.fontSize) / 25));
  for (let y = 0; y < mask.height; y += step) {
    for (let x = 0; x < mask.width; x += step) {
      if (pixels[(y * mask.width + x) * 4 + 3] > 90)
        points.push({ x: rect.left + x - 6, y: rect.top + y - 6 });
    }
  }
  return points;
}

function glyphs(surface: HTMLElement) {
  const letters = [];
  for (const span of surface.querySelectorAll<HTMLElement>(".xterm-rows span")) {
    const text = span.textContent ?? "";
    if (!text.trim()) continue;
    const rect = span.getBoundingClientRect();
    if (!rect.width || rect.top >= innerHeight) continue;
    const cell = rect.width / text.length;
    for (let i = 0; i < text.length; i++) {
      if (text[i].trim())
        letters.push({
          symbol: text[i],
          x: rect.x + cell * (i + 0.5),
          y: rect.y + rect.height / 2,
        });
    }
  }
  return letters;
}

export function assemble(dialog: HTMLDialogElement, surface: HTMLElement) {
  const layer = document.createElement("canvas");
  const ctx = layer.getContext("2d");
  const title = document.querySelector<HTMLElement>("#overview h1");
  if (!ctx || !title) {
    dialog.close();
    return;
  }
  const end = titlePoints(title);
  const start = glyphs(surface);
  if (!start.length || !end.length) {
    dialog.close();
    return;
  }
  const w = innerWidth,
    h = innerHeight;
  const ratio = Math.min(1.6, devicePixelRatio);
  layer.width = w * ratio;
  layer.height = h * ratio;
  ctx.scale(ratio, ratio);
  layer.className = "assembly";
  layer.setAttribute("aria-hidden", "true");
  dialog.append(layer);
  const size = Number.parseFloat(getComputedStyle(title).fontSize);
  const bounds = title.getBoundingClientRect();
  const cx = bounds.left + Math.min(bounds.width / 2, 1.75 * size),
    cy = bounds.top + bounds.height / 2;
  const trace = document.querySelector<HTMLElement>(".evidence")?.getBoundingClientRect();
  const palette = ["#91f9da", "#5befd6", "#9baeff", "#e0ceff", "#be8aff", "#e8fffb"];
  const count = Math.max(end.length, start.length);
  const particles = Array.from({ length: count }, (_, i) => {
    const origin = start[i % start.length];
    const dest = end[i % end.length];
    const a = Math.random() * Math.PI * 2;
    const radius = (0.18 + 0.8 * Math.random()) * Math.min(w * 0.6, h * 0.6);
    return {
      origin,
      dest,
      a,
      radius,
      color: palette[i % palette.length],
      lag: 0.09 * Math.random() + (0.08 * origin.y) / h,
    };
  });
  // A shallow sweep across the terminal releases its glyphs in reading order.
  dialog.dataset.leaving = "true";
  const duration = REVEAL_MS;
  const animations: Animation[] = [];
  for (const node of document.querySelectorAll<HTMLElement>(
    ".masthead, #overview .intro > *, .evidence, .evidence > a, .studio > section:not(#overview)",
  )) {
    const r = node.getBoundingClientRect();
    if (r.top > h) continue;
    const delay = node === title ? 1480 : 1210 + Math.max(0, r.top / h) * 480;
    animations.push(
      node.animate(
        node === title
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [
              { opacity: 0, transform: "translateY(12px)", clipPath: "inset(0 99% 0 0)" },
              { opacity: 1, transform: "translateY(0)", clipPath: "inset(-8px)" },
            ],
        { delay, duration: 420, easing: "cubic-bezier(.22,.8,.2,1)", fill: "backwards" },
      ),
    );
  }
  const origin = performance.now();
  let frame = 0;
  const draw = (now: number) => {
    const t = Math.max(0, (now - origin) / duration);
    if (t >= 1) {
      dialog.close();
      return;
    }
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#06090c";
    ctx.globalAlpha = 1 - ease((t - 0.49) / 0.28);
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.font = `${w < 620 ? 13 : w < 980 ? 16 : 19}px Consolas,monospace`;
    const twist = Math.PI * (1.6 * t - 0.14);
    for (let i = 0; i < count; i++) {
      const { origin: p, dest: q, a, radius, color, lag } = particles[i];
      const travel = ease((t - lag) / 0.53);
      const settle = ease((t - lag - 0.14) / 0.41);
      const angle = a + twist;
      const swirlX = cx + (w * 0.47 - cx) * (1 - settle) + Math.cos(angle) * radius;
      const swirlY =
        cy +
        (h * 0.5 - cy) * (1 - settle) +
        Math.sin(angle) * radius * 0.57 -
        Math.cos(angle) * radius * 0.22;
      const x = (p.x + (swirlX - p.x) * travel) * (1 - settle) + q.x * settle;
      const y = (p.y + (swirlY - p.y) * travel) * (1 - settle) + q.y * settle;
      ctx.fillStyle = color;
      const alpha = (i < start.length ? 1 : travel) * (1 - ease((t - 0.69) / 0.2));
      if (alpha < 0.01) continue;
      ctx.globalAlpha = alpha;
      if (i < start.length && travel < 0.72) ctx.fillText(p.symbol, x, y);
      else {
        const width = 1.5 + settle * size * 0.019;
        ctx.fillRect(x - width / 2, y - width / 2, width, width);
        if (settle < 0.98) {
          ctx.globalAlpha = alpha * 0.42;
          ctx.fillRect(x, y, (x - q.x) * 0.045, 1);
        }
      }
    }
    if (trace && trace.top < h && t > 0.41 && t < 0.9) {
      const scan = ease((t - 0.41) / 0.49);
      ctx.globalAlpha = Math.sin(scan * Math.PI);
      ctx.strokeStyle = "#bda5ff";
      ctx.setLineDash([4, 5]);
      ctx.strokeRect(trace.x, trace.y, trace.width, trace.height * scan);
      ctx.fillStyle = "#75e5d4";
      ctx.fillRect(trace.x, trace.y + trace.height * scan, trace.width, 1.5);
    }
    frame = requestAnimationFrame(draw);
  };
  const timeout = window.setTimeout(() => dialog.close(), duration + 250);
  draw(origin);
  return () => {
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    for (const animation of animations) animation.cancel();
    delete dialog.dataset.leaving;
    layer.remove();
  };
}
