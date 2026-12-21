import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  aim,
  bearing,
  courses,
  distance,
  readGrid,
  shoot,
} from "../src/components/games/golfPhysics";

import { methods } from "../src/components/games/optimizer";

function load(course) {
  const data = readFileSync(`public/terrain/${course.id}.bin`);
  return readGrid(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), course);
}
describe("Bay Area golf grids", () => {
  for (const course of courses) {
    it(`${course.name} has dry land at both ends and a playable path within par`, () => {
      const grid = load(course);
      expect(grid.elevation(grid.tee)).toBeGreaterThan(200);
      expect(grid.elevation(grid.cup)).toBeGreaterThan(0);
      expect(grid.elevation(grid.cup)).toBeLessThan(20);
      let p = grid.tee;
      for (let i = 0; i < course.par; i++) {
        const tuning = i
          ? aim(p, grid.cup, 0.8)
          : { rate: 0.22, momentum: 0.8, angle: bearing(p, grid.cup) };
        const result = shoot(grid, p, tuning);
        expect(["rest", "sunk"]).toContain(result.outcome);
        p = result.path.at(-1);
        if (result.outcome === "sunk") break;
      }
      expect(distance(p, grid.cup)).toBe(0);
    });
  }
  it("projects six distinct putts from the same tee without mutating shot history", () => {
    const g = load(courses[0]);
    const tuning = { rate: 0.22, momentum: 0.8, angle: bearing(g.tee, g.cup) };
    const shots = methods.map((method) => shoot(g, g.tee, tuning, false, { method, decay: 0.01 }));
    expect(
      new Set(shots.map((shot) => Math.round(distance(shot.path.at(-1), g.cup) * g.meters))).size,
    ).toBe(6);
    for (const shot of shots) {
      expect(shot.outcome).toBe("rest");
      expect(shot.path[0]).toEqual(g.tee);
      expect(shot.memory.iteration).toBe(shot.path.length - 1);
      const engine = { method: shot.memory.method, memory: shot.memory, decay: 0.01 };
      const next = shoot(g, shot.path.at(-1), tuning, true, engine);
      expect(next.memory.iteration).toBe(shot.memory.iteration + 1);
    }
    const adam = shoot(g, g.tee, tuning, false, { method: "Adam", decay: 0 });
    const zero = shoot(g, g.tee, tuning, false, { method: "AdamW", decay: 0 });
    expect(adam.path).toEqual(zero.path);
  });
  it("detects water and out-of-bounds shots during high-speed strokes", () => {
    const g = load(courses[0]);
    const tuning = { momentum: 0.95, rate: 0.35, angle: 90 };
    expect(shoot(g, g.tee, tuning).outcome).toBe("water");
    expect(shoot(g, g.tee, { ...tuning, angle: -90 }).outcome).toBe("outside");
  });
  it("a single step moves down the surveyed gradient regardless of aim", () => {
    const g = load(courses[1]);
    const at = g.tee;
    const tuning = { rate: 0.22, momentum: 0.8, angle: 150 };
    const actual = shoot(g, at, tuning, true);
    expect(actual.path).toHaveLength(2);
    expect(g.elevation(actual.path[1])).toBeLessThan(g.elevation(at));
    expect(shoot(g, at, { ...tuning, angle: -40 }, true)).toEqual(actual);
  });
  it("rejects incomplete files before reading any heights", () => {
    expect(() => readGrid(new ArrayBuffer(40), courses[0])).toThrow(/grid/);
  });
});
