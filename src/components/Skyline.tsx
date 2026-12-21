import { type PointerEvent, useEffect, useRef } from "react";
import { districts, type WallItem } from "../lib/wall";

type Spot = { x: number; y: number };
interface Building extends Spot {
  roof: number;
  item: WallItem;
  width: number;
}
const tau = Math.PI * 2;
function line(
  ctx: CanvasRenderingContext2D,
  points: Spot[],
  stroke: string,
  weight = 1,
  fill?: string,
) {
  ctx.beginPath();
  for (const p of points) ctx.lineTo(p.x, p.y);
  if (fill) {
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.lineWidth = weight;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

// Orthographic streets with a gap every three blocks. Cache the facades
// and draw only traveling lights and the selection on animation frames.
function city(ctx: CanvasRenderingContext2D, w: number, h: number, items: WallItem[]) {
  const count = items.length;
  const side = Math.max(5, Math.ceil(Math.sqrt(count * 1.2)));
  const sites = Array.from({ length: side ** 2 }, (_, i) => {
    const axis = (v: number) =>
      v - (side - 1) / 2 + (Math.floor(v / 3) - Math.floor((side - 1) / 3) / 2) * 0.39;
    const u = axis(i % side),
      v = axis(Math.floor(i / side));
    return { x: u * 0.8 - v * 0.6, y: u * 0.6 + v * 0.8, r: u * u + v * v };
  })
    .sort((a, b) => a.r - b.r)
    .slice(0, count)
    .sort((a, b) => a.x - b.x);
  const unit = Math.min(w / (side * 1.41), h / (side * 0.55));
  const tilt = 0.325;
  const project = (x: number, y: number) => ({
    x: w * 0.5 + x * unit,
    y: h * 0.65 + y * unit * tilt,
  });
  const street = (x: number, y: number) => project(x * 0.8 - y * 0.6, x * 0.6 + y * 0.8);
  const gradient = ctx.createRadialGradient(w * 0.52, h * 0.55, 10, w * 0.52, h * 0.55, w * 0.58);
  gradient.addColorStop(0, "#20295a");
  gradient.addColorStop(0.55, "#111b37");
  gradient.addColorStop(1, "#080c18");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  for (let i = -28; i <= 28; i++) {
    for (const sign of [1, -1]) {
      const a = i + 0.5;
      const route = sign > 0 ? [street(a, -32), street(a, 32)] : [street(-32, a), street(32, a)];
      line(ctx, route, i % 4 ? "#77bfff1c" : "#87ceff38", 0.65);
    }
  }
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 4 ? "#69baff59" : "#ffffff88";
    ctx.fillRect(
      (((i * 137.3) % 503) * w) / 503,
      (((i * i * 17) % 577) * h) / 577,
      i % 3 ? 1 : 1.5,
      1,
    );
  }
  const sorted = ["repos", "roles", "projects", "papers"].flatMap((k) =>
    items.filter((i) => i.kind === k),
  );
  const max = new Map(sorted.map(({ kind }) => [kind, 1]));
  for (const item of sorted) max.set(item.kind, Math.max(max.get(item.kind) ?? 1, item.weight));
  const buildings = sites
    .map((site, i) => {
      const item = sorted[i];
      const { x, y } = project(site.x, site.y);
      const height = (0.08 + (0.37 * item.weight) / (max.get(item.kind) ?? 1)) * h;
      return { item, x, y, roof: Math.max(30, y - height), width: unit * 0.63 };
    })
    .sort((a, b) => a.y - b.y);
  for (const [index, b] of buildings.entries()) {
    const { x, y, roof, width } = b;
    const color = districts[b.item.kind].color;
    const dx = width * 0.7,
      dz = width * 0.1,
      dy = dx * tilt;
    const front = { x: x + dz, y: roof + dy },
      back = { x: x - dz, y: roof - dy };
    const left = { x: x - dx, y: roof - dz * tilt },
      right = { x: x + dx, y: roof + dz * tilt };
    for (const p of [left, right]) {
      const down = (v: Spot) => ({ x: v.x, y: v.y + y - roof });
      const face = [front, p, down(p), down(front)];
      line(ctx, face, `${color}80`, 0.7, "#080f20");
      const shade = ctx.createLinearGradient(x, roof, x, y);
      shade.addColorStop(0, color + (p === left ? "75" : "37"));
      shade.addColorStop(1, `${color}06`);
      ctx.fillStyle = shade;
      ctx.fill();
      const floors = Math.floor((y - roof) / Math.max(3.2, h / 76));
      for (let f = 1; f < floors; f++) {
        const off = ((y - roof) * f) / floors;
        const bright = (f * 11 + index * 7) % 13;
        if (bright === 4) continue;
        ctx.setLineDash(bright % 3 ? [1.6, 1.1] : []);
        line(
          ctx,
          [
            { x: front.x, y: front.y + off },
            { x: p.x, y: p.y + off },
          ],
          color + (bright < 3 ? "cc" : p === left ? "76" : "3c"),
          bright < 3 ? 1.1 : 0.75,
        );
      }
      ctx.setLineDash([]);
    }
    line(ctx, [left, back, right, front], `${color}df`, 0.9, "#10172b");
    ctx.fillStyle = `${color}88`;
    ctx.fill();
    if (index % 4 === 0) {
      line(
        ctx,
        [
          { x, y: roof },
          { x, y: roof - 8 },
        ],
        `${color}a0`,
      );
      ctx.fillStyle = "#fff";
      ctx.fillRect(x - 1, roof - 10, 2, 2);
    }
  }
  return buildings;
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, size: number) {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, size);
  halo.addColorStop(0, "white");
  halo.addColorStop(0.13, color);
  halo.addColorStop(1, `${color}00`);
  ctx.fillStyle = halo;
  ctx.fillRect(x - size, y - size, size * 2, size * 2);
}

function light(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  buildings: Building[],
  active: WallItem,
  t: number,
) {
  const selected = buildings.find((b) => b.item.id === active.id);
  if (!selected) return;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if ((i * 2.3 + t) % 6 < 0.45) glow(ctx, b.x, b.roof, districts[b.item.kind].color, 5);
  }
  const { x, y, roof } = selected;
  const color = districts[active.kind].color;
  const beam = ctx.createLinearGradient(x, roof, x, y);
  beam.addColorStop(0, `${color}99`);
  beam.addColorStop(1, `${color}00`);
  const dx = selected.width * 0.7;
  line(
    ctx,
    [
      { x: x - dx, y: roof },
      { x, y: roof - dx * 0.325 },
      { x: x + dx, y: roof },
      { x: x + dx, y },
      { x, y: y + dx * 0.325 },
      { x: x - dx, y },
    ],
    color,
    1.2,
    `${color}28`,
  );
  ctx.fillStyle = beam;
  ctx.fill();
  line(
    ctx,
    [
      { x: x - dx, y: roof },
      { x, y: roof + dx * 0.325 },
      { x: x + dx, y: roof },
    ],
    "#ffffffbc",
  );
  for (let i = 0; i < 3; i++) {
    const dest = buildings[(i * 31 + 9) % buildings.length];
    if (Math.abs(dest.x - x) < w * 0.14) continue;
    const top = Math.min(dest.roof, roof) - Math.min(h * 0.32, Math.abs(dest.x - x) * 0.4);
    const path = (u: number) => ({
      x: x + (dest.x - x) * u,
      y: roof * (1 - u) ** 2 + 2 * (1 - u) * u * top + dest.roof * u * u,
    });
    ctx.beginPath();
    ctx.moveTo(x, roof);
    ctx.quadraticCurveTo((x + dest.x) / 2, top, dest.x, dest.roof);
    ctx.strokeStyle = `${color}61`;
    ctx.stroke();
    const u = (t * 0.34 + i * 0.33) % 1;
    const dot = path(u);
    line(ctx, [path(Math.max(0, u - 0.045)), dot], color, 1.3);
    glow(ctx, dot.x, dot.y, color, 6);
  }
  ctx.beginPath();
  ctx.arc(x, roof, 9 + 2 * Math.sin(t * 3), 0, tau);
  ctx.strokeStyle = color;
  ctx.stroke();
  glow(ctx, x, roof, color, 10);
  const label = active.title.split(":")[0].slice(0, Math.max(10, Math.floor(w / 23)));
  const text = label.length < active.title.split(":")[0].length ? `${label}…` : label;
  ctx.font = "600 12px 'JetBrains Mono',monospace";
  const tw = ctx.measureText(text).width + 18;
  const side = x > w * 0.53 ? -1 : 1;
  const px = Math.min(w - tw - 8, Math.max(8, x + side * (40 + tw / 2) - tw / 2));
  const py = Math.max(6, roof - 62);
  line(
    ctx,
    [
      { x, y: roof },
      { x, y: py + 30 },
      { x: x + side * 18, y: py + 12 },
      { x: px + tw / 2, y: py + 12 },
    ],
    color,
    1,
  );
  ctx.fillStyle = "#040b17ef";
  ctx.fillRect(px, py, tw, 24);
  ctx.strokeStyle = color;
  ctx.strokeRect(px, py, tw, 24);
  ctx.fillStyle = "#fff";
  ctx.fillText(text, px + 9, py + 16);
}

export function Skyline({
  items,
  active,
  playing,
  onPick,
}: {
  items: WallItem[];
  active: WallItem;
  playing: boolean;
  onPick: (id: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const buildings = useRef<Building[]>([]);
  const clock = useRef(0);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || typeof ResizeObserver === "undefined") return;
    const ctx = canvas.getContext("2d");
    const base = document.createElement("canvas");
    const bg = base.getContext("2d");
    if (!ctx || !bg) return;
    let frame = 0,
      last = performance.now();
    let w = 0,
      h = 0;
    const draw = (now: number, force = false) => {
      if (playing) frame = requestAnimationFrame((time) => draw(time));
      if (!force && now - last < 40) return;
      if (playing) clock.current += Math.min(100, now - last) / 1000;
      last = now;
      ctx.drawImage(base, 0, 0, w, h);
      light(ctx, w, h, buildings.current, active, clock.current);
    };
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      if (!w || !h) return;
      const ratio = Math.min(2, devicePixelRatio);
      canvas.width = base.width = Math.round(w * ratio);
      canvas.height = base.height = Math.round(h * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      bg.setTransform(ratio, 0, 0, ratio, 0, 0);
      buildings.current = city(bg, w, h, items);
      cancelAnimationFrame(frame);
      draw(performance.now(), true);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [items, active, playing]);
  const hit = (e: PointerEvent<HTMLCanvasElement>) => {
    const bounds = e.currentTarget.getBoundingClientRect(),
      x = e.clientX - bounds.left,
      y = e.clientY - bounds.top;
    return buildings.current.findLast(
      (b) =>
        Math.abs(x - b.x) <= b.width * 0.74 &&
        y >= b.roof - b.width * 0.25 &&
        y <= b.y + b.width * 0.25,
    );
  };
  return (
    <canvas
      className="skyline"
      ref={ref}
      role="img"
      aria-label="Interactive skyline. Each tower is one record. Use the controls below to browse every record."
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const b = hit(e);
        e.currentTarget.title = b
          ? `${b.item.title} · ${b.item.value}`
          : "Select a tower to inspect it";
        e.currentTarget.style.cursor = b ? "pointer" : "crosshair";
      }}
      onPointerUp={(e) => {
        if (e.button !== 0) return;
        const b = hit(e);
        if (b) onPick(b.item.id);
      }}
    />
  );
}
