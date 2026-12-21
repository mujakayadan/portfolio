// An occasional visitor. Draw at sprite resolution so every feather stays crisp.
function draw(ctx: CanvasRenderingContext2D, t: number, flying: boolean, laying: boolean) {
  ctx.clearRect(0, 0, 32, 28);
  function box(x: number, y: number, w: number, h: number, c: string) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  }
  const ink = "#30243c",
    rust = "#cc4d32",
    comb = "#ff6350",
    gold = "#ffb64d",
    white = "#fff9e8",
    shade = "#e7d4c7",
    shadow = "#bc9c9d";
  // Feet, then the body and raised tail.
  for (const x of [12, 18]) {
    box(x, 22, 1, 5, gold);
    box(x - 1, 26, 5, 1, gold);
  }
  ctx.save();
  ctx.translate(0, laying ? 2 : 0);
  box(2, 11, 5, 3, shadow);
  box(1, 8, 4, 4, shade);
  box(4, 10, 4, 5, white);
  box(1, 14, 8, 2, shade);
  box(3, 16, 7, 3, shadow);
  box(6, 12, 17, 8, white);
  box(7, 19, 15, 3, shade);
  box(9, 21, 11, 2, shadow);
  box(20, 10, 5, 8, white);
  box(22, 16, 2, 3, shade);
  // Comb, beak, wattle.
  ctx.save();
  ctx.translate(0, !flying && t > 1800 && t < 2010 ? 2 : 0);
  box(19, 5, 8, 2, rust);
  box(18, 3, 3, 3, comb);
  box(21, 2, 3, 4, comb);
  box(25, 3, 2, 2, comb);
  box(18, 7, 9, 6, white);
  box(20, 6, 6, 2, white);
  box(17, 9, 5, 6, white);
  box(24, 12, 3, 4, rust);
  box(25, 12, 2, 3, comb);
  box(27, 10, 4, 2, gold);
  box(27, 12, 2, 1, "#e87a28");
  box(23, 8, 2, !flying && t > 2290 && t < 2420 ? 1 : 3, ink);
  box(21, 11, 2, 1, "#ffbba0");
  ctx.restore();
  // Flap by folding the primary feathers past the shoulder.
  if (!flying) {
    box(7, 15, 10, 4, shadow);
    box(9, 18, 6, 2, shadow);
    box(7, 14, 9, 4, shade);
    box(6, 13, 8, 2, white);
    box(11, 15, 4, 1, white);
  } else {
    const lift = Math.sin(t * 0.032);
    for (let i = 0; i < 10; i++) {
      const y = 13 - Math.round(lift * i);
      box(14 - i, y, 4, 5, shadow);
      box(14 - i, y, 4, 4, i % 3 ? white : shade);
    }
  }
  ctx.restore();
}

export function installVisitor() {
  if (!window.matchMedia) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let timer = 0,
    frame = 0,
    active = false;
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 28;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "percher";
  const egg = document.createElement("a");
  egg.className = "shell-egg";
  egg.href = "/papers/egg-sexing-shape-index/";
  egg.title = "Read the egg shape paper";
  egg.setAttribute("aria-label", egg.title);
  const clear = () => {
    cancelAnimationFrame(frame);
    canvas.remove();
    egg.remove();
    active = false;
  };
  const blocked = () =>
    document.hidden ||
    reduced.matches ||
    document.querySelector(
      "dialog[open],.video-call,textarea:focus,input:focus,[contenteditable=true]:focus",
    );
  function fly() {
    if (active || blocked()) return;
    const targets = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".studio h1,.studio h2,.evidence,.work-grid img,.paper-line,.work-index details",
      ),
    );
    const visible = targets.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.top > 141 && r.top < innerHeight - 44 && r.width > 95;
    });
    if (!visible.length) return;
    const target = visible[Math.floor(Math.random() * visible.length)];
    const rect = target.getBoundingClientRect();
    const scale = target.tagName === "H1" ? 1.18 : innerWidth < 600 ? 1.55 : 2;
    const width = 32 * scale;
    const x =
      rect.left + Math.min(target.tagName === "H1" ? 24 : rect.width * 0.4, rect.width - 50);
    const y = rect.top + (target.tagName === "H1" ? 11 : target.tagName === "H2" ? 7 : 0);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const paint = ctx;
    const dir = x < innerWidth * 0.5 ? 1 : -1;
    const start = dir === 1 ? -width : innerWidth + width;
    const end = dir === 1 ? innerWidth + width : -width;
    canvas.style.width = `${width}px`;
    document.body.append(canvas);
    active = true;
    const origin = performance.now();
    const top = scrollY;
    function tick(now: number) {
      const t = now - origin;
      if (
        (t > 10500 && document.activeElement !== egg) ||
        Math.abs(scrollY - top) > 48 ||
        blocked()
      ) {
        clear();
        return;
      }
      const approach = Math.max(0, 1 - t / 1450);
      const leave = Math.min(1, Math.max(0, (t - 3300) / 1500));
      const hop = Math.min(1, Math.max(0, (t - 2470) / 390));
      const flying = approach > 0 || leave > 0;
      const px =
        x +
        (start - x) * approach ** 1.4 +
        (end - x) * leave ** 1.22 +
        dir * hop * (scale < 1.5 ? 20 : 31);
      const py =
        y +
        top -
        scrollY -
        105 * approach -
        140 * leave -
        11 * Math.sin(hop * Math.PI) +
        (flying ? Math.sin(t / 94) * 5 : 0);
      if (leave < 1) {
        canvas.style.transform = `translate3d(${px - width / 2}px,${py - 27 * scale}px,0) scaleX(${dir}) rotate(${approach * 9 - leave * 19}deg)`;
        draw(paint, t, flying, t > 2190 && t < 2470);
      } else canvas.remove();
      if (t > 2450 && !egg.isConnected) {
        egg.style.left = `${x - dir * 10 - 16}px`;
        egg.style.top = `${y + top - 29}px`;
        document.body.append(egg);
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  function schedule(delay: number) {
    timer = window.setTimeout(() => {
      fly();
      schedule(110000 + Math.random() * 120000);
    }, delay);
  }
  schedule(22000 + Math.random() * 18000);
  window.addEventListener("muja:hatch", fly);
  window.addEventListener("resize", clear);
  window.addEventListener("pagehide", clear);
  return () => {
    clearTimeout(timer);
    clear();
    window.removeEventListener("muja:hatch", fly);
    window.removeEventListener("resize", clear);
    window.removeEventListener("pagehide", clear);
  };
}
