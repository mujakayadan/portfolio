import { describe, expect, it } from "vitest";
import { type Memory, type Method, methods, update } from "../components/games/optimizer";

const point = { x: 2, y: -3 };
const zero = { x: 0, y: 0 };
function step(method: Method, x: number, y: number, memory?: Memory, decay = 0.01) {
  return update({ method, memory, decay }, point, { x, y }, zero, 0.1, 0.8);
}

describe("Loss Golf optimizers", () => {
  it("preserves the legacy momentum rule while plain SGD has no gradient carry", () => {
    const g = { x: 1.5, y: -2 };
    const v = { x: 0.25, y: -0.5 };
    const m = update({ method: "Momentum", decay: 0 }, point, g, v, 0.1, 0.8);
    expect(m.delta.x).toBeCloseTo(0.05);
    expect(m.delta.y).toBeCloseTo(-0.2);
    expect(m.drift).toEqual(m.delta);
    const s = step("SGD", 1.5, -2);
    expect(s.delta.x).toBeCloseTo(-0.15);
    expect(s.delta.y).toBeCloseTo(0.2);
    expect(s.drift).toEqual(zero);
  });
  it("AdaGrad accumulates squared gradients separately for each axis", () => {
    const a = step("AdaGrad", 3, 0);
    const b = step("AdaGrad", 4, -4, a.memory);
    expect(b.memory.second).toEqual({ x: 25, y: 16 });
    expect(b.delta.x).toBeCloseTo(-0.08, 7);
    expect(b.delta.y).toBeCloseTo(0.1, 7);
  });
  it("RMSprop fades old squares even on a flat axis", () => {
    const a = step("RMSprop", 2, 3);
    const b = step("RMSprop", 1, 0, a.memory);
    expect(b.memory.second.x).toBeCloseTo(0.46, 8);
    expect(b.memory.second.y).toBeCloseTo(0.81, 8);
    expect(b.delta.x).toBeCloseTo(-0.1 / Math.sqrt(0.46), 7);
    expect(b.delta.y).toBe(0);
  });
  it("Adam corrects bias at both the first and subsequent steps", () => {
    const a = step("Adam", 2, -4);
    expect(a.delta.x).toBeCloseTo(-0.1, 7);
    expect(a.delta.y).toBeCloseTo(0.1, 7);
    const b = step("Adam", -1, 0, a.memory);
    expect(b.memory.iteration).toBe(2);
    expect(b.delta.x).toBeCloseTo((-0.1 * (0.08 / 0.19)) / Math.sqrt(0.004996 / 0.001999), 7);
    expect(b.delta.y).toBeGreaterThan(0);
    expect(a.memory.iteration).toBe(1);
  });
  it("AdamW applies decay without contaminating its moments", () => {
    const a = step("Adam", 2, -4);
    const w = step("AdamW", 2, -4, undefined, 0.05);
    expect(w.memory.first).toEqual(a.memory.first);
    expect(w.memory.second).toEqual(a.memory.second);
    expect(w.delta.x).toBeCloseTo(a.delta.x - 0.01, 9);
    expect(w.delta.y).toBeCloseTo(a.delta.y + 0.015, 9);
    expect(step("AdamW", 2, -4, undefined, 0).delta).toEqual(a.delta);
    expect(step("AdamW", 0, 0).delta.x).toBeCloseTo(-0.002, 9);
  });
  it("ignores another method's history and keeps kicks out of adaptive statistics", () => {
    const a = step("Adam", 2, 3);
    for (const method of methods) {
      const b = step(method, 0, 0);
      expect(Number.isFinite(b.delta.x + b.delta.y)).toBe(true);
      if (method !== "Adam") expect(step(method, 0, 0, a.memory)).toEqual(b);
      const kicked = update({ method, decay: 0.01 }, point, zero, point, 0.1, 0.8);
      expect(kicked.memory).toEqual(b.memory);
    }
  });
});
