import { type Engine, type Memory, original, update } from "./optimizer";
export type Point2D = { x: number; y: number };
type Coordinates = [number, number];
export interface Course {
  id: string;
  name: string;
  tee: [string, ...Coordinates];
  cup: [string, ...Coordinates];
  par: number;
  contours: number;
  maxHeight: number;
  places: [string, ...Coordinates, "water" | "city" | "peak"][];
}
export const courses: Course[] = [
  {
    id: "gate",
    name: "Golden Gate",
    par: 3,
    contours: 25,
    maxHeight: 315,
    tee: ["Twin Peaks", -122.4477, 37.7516],
    cup: ["Baker Beach", -122.4835, 37.792],
    places: [
      ["PACIFIC OCEAN", -122.539, 37.768, "water"],
      ["MARIN HEADLANDS", -122.517, 37.832, "city"],
      ["Alcatraz", -122.4229, 37.8267, "peak"],
      ["SAN FRANCISCO", -122.41, 37.776, "city"],
      ["SAN FRANCISCO BAY", -122.367, 37.803, "water"],
      ["Treasure Island", -122.37, 37.823, "peak"],
    ],
  },
  {
    id: "berkeley",
    name: "East Bay",
    par: 4,
    contours: 40,
    maxHeight: 570,
    tee: ["Grizzly Peak", -122.2338, 37.882],
    cup: ["Fourth Street", -122.299, 37.869],
    places: [
      ["SAN FRANCISCO BAY", -122.335, 37.876, "water"],
      ["ALBANY", -122.297, 37.89, "city"],
      ["BERKELEY", -122.27, 37.858, "city"],
      ["EMERYVILLE", -122.287, 37.841, "city"],
      ["Tilden Park", -122.244, 37.904, "peak"],
      ["ORINDA", -122.181, 37.878, "city"],
    ],
  },
  {
    id: "tam",
    name: "Mount Tam",
    par: 5,
    contours: 50,
    maxHeight: 790,
    tee: ["East Peak", -122.5778, 37.929],
    cup: ["Stinson Beach", -122.641, 37.899],
    places: [
      ["BOLINAS LAGOON", -122.681, 37.925, "water"],
      ["PACIFIC OCEAN", -122.664, 37.889, "water"],
      ["Mount Tamalpais", -122.602, 37.939, "city"],
      ["Muir Woods", -122.576, 37.892, "peak"],
      ["MILL VALLEY", -122.542, 37.907, "city"],
    ],
  },
];

export const width = 680,
  height = 360;
export function readGrid(data: ArrayBuffer, course: Course) {
  const head = new DataView(data);
  const stride = width + 1;
  if (
    data.byteLength !== 40 + 2 * stride * (height + 1) ||
    head.getUint16(0, true) !== stride ||
    head.getUint16(2, true) !== height + 1
  )
    throw new Error("Invalid elevation grid");
  const meters = head.getUint32(4, true);
  const [west, north, dx, dy] = [8, 16, 24, 32].map((i) => head.getFloat64(i, true));
  const locate = (lon: number, lat: number) => ({ x: (lon - west) / dx, y: (north - lat) / dy });
  const at = (x: number, y: number) =>
    head.getUint16(
      40 + 2 * (Math.min(height, Math.max(0, y)) * stride + Math.min(width, Math.max(0, x))),
      true,
    ) / 10;
  const elevation = ({ x, y }: Point2D) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      a = x - i,
      b = y - j;
    return (
      (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) +
      (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
    );
  };
  const slope = ({ x, y }: Point2D) => {
    // Central differences span several DEM samples to smooth small surface features.
    const h = 3;
    return {
      x: (elevation({ x: x + h, y }) - elevation({ x: x - h, y })) / (2 * h * meters),
      y: (elevation({ x, y: y + h }) - elevation({ x, y: y - h })) / (2 * h * meters),
    };
  };
  const tee = locate(course.tee[1], course.tee[2]);
  const cup = locate(course.cup[1], course.cup[2]);
  if (!(meters > 0 && dx > 0 && dy > 0 && elevation(tee) > 0 && elevation(cup) > 0))
    throw new Error("Invalid course");
  return { course, meters, locate, at, elevation, slope, tee, cup };
}
export type Grid = ReturnType<typeof readGrid>;
export const distance = (a: Point2D, b: Point2D) => Math.hypot(b.x - a.x, b.y - a.y);
export const bearing = (a: Point2D, b: Point2D) =>
  Math.round((Math.atan2(a.y - b.y, b.x - a.x) * 180) / Math.PI);
export const cupRadius = 9;
export type Tuning = { rate: number; momentum: number; angle: number };
export type Outcome = "rest" | "water" | "outside" | "sunk";
export interface Shot {
  path: Point2D[];
  outcome: Outcome;
  memory?: Memory;
}
// Arcade scale in map cells. Both the flat-ground aim estimate and the
// projected path use the same impulse and momentum decay over one stroke.
const kick = 62;
const slopeGain = 12;
const steps = 32;
export function aim(from: Point2D, to: Point2D, momentum: number) {
  const length = distance(from, to);
  const gain = (1 - momentum ** steps) / (1 - momentum);
  return {
    angle: bearing(from, to),
    rate: Math.max(0.01, Math.min(0.35, Math.round((100 * length) / (gain * kick)) / 100)),
    momentum,
  };
}
export function shoot(
  grid: Grid,
  start: Point2D,
  tuning: Tuning,
  single = false,
  engine: Engine = original,
): Shot {
  const { rate, momentum, angle } = tuning;
  const rad = (angle * Math.PI) / 180;
  const path = [start];
  let velocity = { x: 0, y: 0 };
  let memory = engine.memory;
  for (let t = 0; t < (single ? 1 : steps); t++) {
    const p = path[path.length - 1];
    // Parameter space is centered on the map, with 12 cells per unit.
    // Decoupled decay is independent of the flag's location.
    const center = { x: (p.x - width / 2) / slopeGain, y: (p.y - height / 2) / slopeGain };
    const result = update({ ...engine, memory }, center, grid.slope(p), velocity, rate, momentum);
    memory = result.memory;
    velocity = result.drift;
    const v = { x: result.delta.x * slopeGain, y: result.delta.y * slopeGain };
    if (t === 0 && !single) {
      const force = rate * kick;
      v.x += force * Math.cos(rad);
      v.y -= force * Math.sin(rad);
      velocity.x += (force * Math.cos(rad)) / slopeGain;
      velocity.y -= (force * Math.sin(rad)) / slopeGain;
    }
    // Sweep each segment so a fast shot can't skip over a cup or cross the shore.
    const n = Math.max(1, Math.ceil(Math.hypot(v.x, v.y) * 2));
    for (let i = 1; i <= n; i++) {
      const q = { x: p.x + (v.x * i) / n, y: p.y + (v.y * i) / n };
      if (q.x < 0 || q.x > width || q.y < 0 || q.y > height)
        return { path: [...path, q], outcome: "outside" };
      if (distance(q, grid.cup) <= cupRadius) return { path: [...path, grid.cup], outcome: "sunk" };
      if (grid.elevation(q) <= 0) return { path: [...path, q], outcome: "water" };
      if (i === n) path.push(q);
    }
    if (Math.hypot(v.x, v.y) < 0.05) break;
  }
  return { path, outcome: "rest", memory };
}
