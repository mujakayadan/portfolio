import { cupRadius, type Grid, height, type Point2D, type Shot, width } from "./golfPhysics";
import { drawProjections, type Method, type Projection } from "./optimizer";

type Pen = CanvasRenderingContext2D;
const palette = [
  [0, 36, 113, 107],
  [0.12, 54, 136, 106],
  [0.32, 111, 153, 99],
  [0.56, 188, 170, 108],
  [0.8, 202, 139, 87],
  [1, 255, 222, 159],
];
const blend = (a: number, b: number, f: number) => a + (b - a) * f;

function relief(grid: Grid) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  if (!pen) return canvas;
  const image = pen.createImageData(width, height);
  const { at, course, meters } = grid;
  const count = width * height;
  // Distance to the shoreline gives the ocean its depth bands. It is not bathymetry.
  const coast = new Float32Array(count).fill(100);
  for (let i = 0; i < count; i++) {
    if (at(i % width, Math.floor(i / width)) > 0) coast[i] = 0;
    else
      coast[i] = Math.min(
        100,
        i % width ? coast[i - 1] + 1 : 100,
        i >= width ? coast[i - width] + 1 : 100,
      );
  }
  for (let i = count - 1; i >= 0; i--) {
    const x = i % width,
      y = Math.floor(i / width);
    const z = at(x, y);
    let r: number, g: number, b: number;
    if (!z) {
      const d = Math.min(
        coast[i],
        x < width - 1 ? coast[i + 1] + 1 : 100,
        y < height - 1 ? coast[i + width] + 1 : 100,
      );
      coast[i] = d;
      const tint = Math.exp(-d / 24) + (d === 1 ? 0.95 : d === 5 ? 0.19 : d === 12 ? 0.1 : 0);
      r = 9 + 14 * tint;
      g = 29 + 59 * tint;
      b = 53 + 57 * tint;
    } else {
      const t = Math.min(1, z / course.maxHeight);
      const idx = palette.findIndex((stop) => stop[0] >= t);
      const a = palette[idx - 1],
        c = palette[idx],
        f = (t - a[0]) / (c[0] - a[0]);
      const east = at(x + 1, y),
        south = at(x, y + 1);
      const dx = (east - at(x - 1, y)) / meters,
        dy = (south - at(x, y - 1)) / meters;
      const contour = Math.floor(z / course.contours);
      const line =
        Math.floor(east / course.contours) !== contour ||
        Math.floor(south / course.contours) !== contour;
      const light = (0.88 + Math.tanh((dx + dy) * 1.65) * 0.42) * (line ? 0.74 : 1);
      r = blend(a[1], c[1], f) * light;
      g = blend(a[2], c[2], f) * light;
      b = blend(a[3], c[3], f) * light;
    }
    const j = i * 4;
    image.data[j] = r;
    image.data[j + 1] = g;
    image.data[j + 2] = b;
    image.data[j + 3] = 255;
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}
function line(ctx: Pen, pts: Point2D[], color: string, w: number, dash: number[] = []) {
  ctx.beginPath();
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.lineWidth = w;
  ctx.strokeStyle = color;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}
function circle(ctx: Pen, p: Point2D, r: number, fill: string, stroke: string, weight = 1) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, 2 * Math.PI);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = weight;
  ctx.stroke();
}
function label(ctx: Pen, p: Point2D, text: string, color: string, size = 10) {
  ctx.font = `bold ${size}px "JetBrains Mono",monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#031322b0";
  ctx.strokeText(text, p.x, p.y);
  ctx.fillStyle = color;
  ctx.fillText(text, p.x, p.y);
}

export function cartography(grid: Grid, compact: boolean) {
  const { course, locate, cup, tee, meters } = grid;
  const base = document.createElement("canvas");
  base.width = width * 2;
  base.height = height * 2;
  const ctx = base.getContext("2d");
  if (!ctx) return base;
  ctx.scale(2, 2);
  ctx.drawImage(relief(grid), 0, 0);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (let x = 20; x < width; x += 40)
    line(
      ctx,
      [
        { x, y: 0 },
        { x, y: height },
      ],
      "#bdfffc14",
      0.6,
    );
  for (let y = 20; y < height; y += 40)
    line(
      ctx,
      [
        { x: 0, y },
        { x: width, y },
      ],
      "#bdfffc14",
      0.6,
    );
  if (course.id === "gate") {
    const bridge = [locate(-122.474, 37.806), locate(-122.4798, 37.833)];
    line(ctx, bridge, "#122337", 5);
    line(ctx, bridge, "#ff8359", 2.6);
    for (const t of [0.27, 0.72]) {
      const x = blend(bridge[0].x, bridge[1].x, t),
        y = blend(bridge[0].y, bridge[1].y, t);
      line(
        ctx,
        [
          { x: x - 4, y: y + 1 },
          { x: x + 4, y: y - 1 },
        ],
        "#ffd295",
        2,
      );
    }
    label(ctx, locate(-122.455, 37.818), "Golden Gate", "#ffb096", compact ? 14 : 10);
  }
  for (const [name, lon, lat, kind] of course.places) {
    const p = locate(lon, lat);
    if (compact && (kind === "peak" || p.x > 560 || p.y < 44)) continue;
    if (kind === "peak") circle(ctx, p, 2, "#ffecbd", "#382c33");
    label(
      ctx,
      { x: p.x, y: p.y + (kind === "peak" ? 12 : 0) },
      name,
      kind === "water" ? "#8cd5e0" : kind === "peak" ? "#ffebc5" : "#ffffffdc",
      compact ? 14 : 10,
    );
  }
  const scale = compact ? 1.35 : 1;
  ctx.save();
  ctx.translate(width - 27 * scale, 30 * scale);
  ctx.scale(scale, scale);
  circle(ctx, { x: 0, y: 0 }, 17, "#03142794", "#ffffff55");
  label(ctx, { x: 0, y: -7 }, "N", "#fff", 8);
  ctx.beginPath();
  ctx.moveTo(0, -1);
  ctx.lineTo(5, 11);
  ctx.lineTo(0, 8);
  ctx.lineTo(-5, 11);
  ctx.closePath();
  ctx.fillStyle = "#a5fff6";
  ctx.fill();
  ctx.restore();
  const km = compact ? 2 : 1;
  const bar = (km * 1000) / meters;
  line(
    ctx,
    [
      { x: 18, y: height - 21 },
      { x: 18, y: height - 16 },
      { x: 18 + bar, y: height - 16 },
      { x: 18 + bar, y: height - 21 },
    ],
    "#ffffffdc",
    1.6,
  );
  label(ctx, { x: 18 + bar / 2, y: height - 31 }, `${km} km`, "#fff", compact ? 15 : 10);
  circle(ctx, tee, 4, "#121224", "#f9fafb");
  label(
    ctx,
    { x: tee.x, y: tee.y + (course.id === "berkeley" ? -22 : 21) * scale },
    course.tee[0],
    "#fff",
    compact ? 20 : 12,
  );
  circle(ctx, cup, cupRadius, "#210b26b5", "#fff", 1.4);
  circle(ctx, cup, 3, "#0e0f24", "#ff6bb5", 1.4);
  line(ctx, [cup, { x: cup.x, y: cup.y - 28 * scale }], "#fff", 2);
  ctx.beginPath();
  ctx.moveTo(cup.x, cup.y - 29 * scale);
  ctx.lineTo(cup.x + 20 * scale, cup.y - 22 * scale);
  ctx.lineTo(cup.x, cup.y - 16 * scale);
  ctx.closePath();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#fff";
  ctx.stroke();
  ctx.fillStyle = "#ff398a";
  ctx.fill();
  label(ctx, { x: cup.x, y: cup.y - 40 * scale }, course.cup[0], "#fff", compact ? 20 : 12);
  return base;
}

export function paintRound(
  canvas: HTMLCanvasElement,
  base: HTMLCanvasElement,
  ball: Point2D,
  trail: Shot[],
  preview: Shot | null,
  won: boolean,
  paths: Projection[],
  method: Method,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.drawImage(base, 0, 0, width, height);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const shot of trail) {
    const hazard = shot.outcome === "water" || shot.outcome === "outside";
    line(ctx, shot.path, "#07152394", 4);
    line(ctx, shot.path, hazard ? "#ff7176" : "#4cfff1", 2);
    circle(ctx, shot.path[0], 3, "#4cfff1", "#0b222e");
  }
  if (paths.length) drawProjections(ctx, paths, method);
  else if (preview) {
    const first = preview.path.slice(0, 9);
    line(ctx, first, "#051528aa", 3.8);
    line(ctx, first, "#fff6aa", 2.4, [1, 5]);
    circle(ctx, first[first.length - 1], 3, "#fff6aa", "#04172e");
  }
  ctx.shadowColor = won ? "#ff47bf" : "#51efff";
  ctx.shadowBlur = 18;
  circle(ctx, ball, 8, "#101326", "#fff", 1);
  circle(ctx, ball, 5.7, won ? "#fc6fad" : "#fff", "#55f5ff", 1.4);
  ctx.shadowBlur = 0;
}
