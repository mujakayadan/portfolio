import type { Point2D } from "./golfPhysics";

export const methods = ["Momentum", "SGD", "AdaGrad", "RMSprop", "Adam", "AdamW"] as const;
export type Method = (typeof methods)[number];
export const colors: Record<Method, string> = {
  Momentum: "#56f4dc",
  SGD: "#ffda85",
  AdaGrad: "#9cdcff",
  RMSprop: "#d6a4ff",
  Adam: "#f886b9",
  AdamW: "#ff9863",
};
export interface Memory {
  method: Method;
  iteration: number;
  first: Point2D;
  second: Point2D;
}

export interface Engine {
  method: Method;
  decay: number;
  memory?: Memory;
}

export const original: Engine = { method: "Momentum", decay: 0.01 };
const zero = { x: 0, y: 0 };
const epsilon = 1e-8;

// A kick is external to the optimizer. It never enters Adam's moments or
// the squared-gradient accumulators. Momentum uses the original velocity rule.
export function update(
  engine: Engine,
  position: Point2D,
  gradient: Point2D,
  velocity: Point2D,
  rate: number,
  roll: number,
) {
  const { method, decay } = engine;
  const previous = engine.memory?.method === method ? engine.memory : undefined;
  const t = (previous?.iteration ?? 0) + 1;
  const first = { ...zero };
  const second = { ...zero };
  const drift = { ...zero };
  const delta = { ...zero };
  for (const axis of ["x", "y"] as const) {
    const g = gradient[axis];
    const m = previous?.first[axis] ?? 0;
    const v = previous?.second[axis] ?? 0;
    drift[axis] = roll * velocity[axis];
    let step = g;
    if (method === "AdaGrad" || method === "RMSprop") {
      second[axis] = method === "AdaGrad" ? v + g * g : 0.9 * v + 0.1 * g * g;
      step = g / (Math.sqrt(second[axis]) + epsilon);
    } else if (method === "Adam" || method === "AdamW") {
      first[axis] = 0.9 * m + 0.1 * g;
      second[axis] = 0.999 * v + 0.001 * g * g;
      const corrected = first[axis] / (1 - 0.9 ** t);
      step = corrected / (Math.sqrt(second[axis] / (1 - 0.999 ** t)) + epsilon);
    }
    // AdamW's parameter shrinkage is separate from the gradient and its moments.
    const shrink = method === "AdamW" ? rate * decay * position[axis] : 0;
    delta[axis] = drift[axis] - rate * step - shrink;
    if (method === "Momentum") drift[axis] = delta[axis];
  }
  const memory: Memory = { method, iteration: t, first, second };
  return { delta, drift, memory };
}
export interface Projection {
  method: Method;
  path: Point2D[];
  result: string;
}
export function drawProjections(
  ctx: CanvasRenderingContext2D,
  paths: Projection[],
  selected: Method,
) {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const shot of [...paths].sort(
    (a, b) => Number(a.method === selected) - Number(b.method === selected),
  )) {
    const active = shot.method === selected;
    ctx.beginPath();
    for (const p of shot.path) ctx.lineTo(p.x, p.y);
    ctx.setLineDash(active ? [] : [4, 3]);
    ctx.strokeStyle = "#060821b0";
    ctx.lineWidth = active ? 4.8 : 3.4;
    ctx.stroke();
    ctx.strokeStyle = colors[shot.method];
    ctx.lineWidth = active ? 2.7 : 1.7;
    ctx.stroke();
    ctx.setLineDash([]);
    const p = shot.path[shot.path.length - 1];
    ctx.beginPath();
    ctx.arc(p.x, p.y, active ? 4.8 : 3, 0, 2 * Math.PI);
    ctx.fillStyle = colors[shot.method];
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = "#071128";
    ctx.stroke();
  }
  ctx.restore();
}
