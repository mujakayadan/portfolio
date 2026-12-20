import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePrefersReducedMotion, useViewportActive } from "./useViewportActive";

interface Point2D {
  x: number;
  y: number;
}

interface LandscapeHole {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  par: number;
  domain: { xMin: number; xMax: number; yMin: number; yMax: number };
  start: Point2D;
  globalMin: Point2D;
  trap?: Point2D;
  captureRadius: number;
  defaultLr: number;
  defaultMomentum: number;
  defaultAngleDeg: number;
  maxLossDisplay: number;
  loss: (x: number, y: number) => number;
  grad: (x: number, y: number) => Point2D;
}

type HoleStatus = "ready" | "rolling" | "converged" | "trapped" | "diverged";

interface SimSnapshot {
  pos: Point2D;
  vel: Point2D;
  trail: Point2D[];
  strokes: number;
  status: HoleStatus;
  message: string;
}

const CANVAS_LOGICAL_WIDTH = 680;
const CANVAS_LOGICAL_HEIGHT = 360;
const BURST_STEPS = 26;
const DIVERGE_MARGIN = 1.6;
const DIVERGE_LOSS_LIMIT = 450;

const HOLES: LandscapeHole[] = [
  {
    id: "saddle-basin",
    code: "H1",
    name: "Saddle Basin",
    subtitle: "Gentle ridge + shallow decoy dip guarding the global well",
    par: 3,
    domain: { xMin: -2.4, xMax: 2.4, yMin: -1.4, yMax: 1.4 },
    start: { x: -1.85, y: 0.72 },
    globalMin: { x: 1.35, y: -0.2 },
    trap: { x: -0.55, y: -0.62 },
    captureRadius: 0.19,
    defaultLr: 0.08,
    defaultMomentum: 0.55,
    defaultAngleDeg: -15,
    maxLossDisplay: 6.0,
    loss: (x, y) => {
      const globalWell = 1 - Math.exp(-((x - 1.35) ** 2 + (y + 0.2) ** 2) * 1.15);
      const decoyTrap = -0.38 * Math.exp(-((x + 0.55) ** 2 + (y + 0.62) ** 2) * 3.4);
      const ridge = 0.42 * Math.exp(-((x - 0.15) ** 2 * 2.2 + (y - 0.1) ** 2 * 1.3));
      const bowl = 0.14 * (x * x + y * y);
      return 1.25 * globalWell + decoyTrap + ridge + bowl;
    },
    grad: (x, y) => {
      const dxG = x - 1.35;
      const dyG = y + 0.2;
      const eG = Math.exp(-(dxG * dxG + dyG * dyG) * 1.15);
      const dxT = x + 0.55;
      const dyT = y + 0.62;
      const eT = Math.exp(-(dxT * dxT + dyT * dyT) * 3.4);
      const dxR = x - 0.15;
      const dyR = y - 0.1;
      const eR = Math.exp(-(dxR * dxR * 2.2 + dyR * dyR * 1.3));

      const gx = 1.25 * 2.3 * dxG * eG + 0.38 * 6.8 * dxT * eT - 0.42 * 4.4 * dxR * eR + 0.28 * x;
      const gy = 1.25 * 2.3 * dyG * eG + 0.38 * 6.8 * dyT * eT - 0.42 * 2.6 * dyR * eR + 0.28 * y;
      return { x: gx, y: gy };
    },
  },
  {
    id: "rosenbrock-ravine",
    code: "H2",
    name: "Rosenbrock Ravine",
    subtitle: "Narrow curved canyon where large η ricochets off steep walls",
    par: 4,
    domain: { xMin: -2.0, xMax: 2.0, yMin: -0.9, yMax: 2.3 },
    start: { x: -1.45, y: 1.55 },
    globalMin: { x: 1.0, y: 1.0 },
    captureRadius: 0.2,
    defaultLr: 0.04,
    defaultMomentum: 0.65,
    defaultAngleDeg: -35,
    maxLossDisplay: 18.0,
    loss: (x, y) => {
      const a = 1 - x;
      const b = y - x * x;
      return 0.14 * (a * a + 10 * b * b);
    },
    grad: (x, y) => {
      const b = y - x * x;
      const gx = 0.14 * (-2 * (1 - x) - 40 * x * b);
      const gy = 0.14 * (20 * b);
      return { x: gx, y: gy };
    },
  },
  {
    id: "twin-wells",
    code: "H3",
    name: "Twin Wells",
    subtitle: "Local minimum trap blocks the direct line — curve or overshoot with β",
    par: 4,
    domain: { xMin: -2.3, xMax: 2.3, yMin: -1.4, yMax: 1.4 },
    start: { x: -1.75, y: -0.1 },
    globalMin: { x: 1.45, y: 0.18 },
    trap: { x: -0.35, y: -0.05 },
    captureRadius: 0.19,
    defaultLr: 0.09,
    defaultMomentum: 0.72,
    defaultAngleDeg: 25,
    maxLossDisplay: 4.5,
    loss: (x, y) => {
      const gX = x - 1.45;
      const gY = y - 0.18;
      const tX = x + 0.35;
      const tY = y + 0.05;
      const globalWell = -1.55 * Math.exp(-(gX * gX + gY * gY) * 1.45);
      const trapWell = -1.05 * Math.exp(-(tX * tX + tY * tY) * 2.15);
      const barrier = 0.52 * Math.exp(-((x - 0.58) ** 2 * 5.2 + y * y * 2.4));
      const bowl = 0.24 * (x * x + y * y) + 1.45;
      return bowl + globalWell + trapWell + barrier;
    },
    grad: (x, y) => {
      const gX = x - 1.45;
      const gY = y - 0.18;
      const eG = Math.exp(-(gX * gX + gY * gY) * 1.45);
      const tX = x + 0.35;
      const tY = y + 0.05;
      const eT = Math.exp(-(tX * tX + tY * tY) * 2.15);
      const bX = x - 0.58;
      const eB = Math.exp(-(bX * bX * 5.2 + y * y * 2.4));

      const gx = 0.48 * x + 1.55 * 2.9 * gX * eG + 1.05 * 4.3 * tX * eT - 0.52 * 10.4 * bX * eB;
      const gy = 0.48 * y + 1.55 * 2.9 * gY * eG + 1.05 * 4.3 * tY * eT - 0.52 * 4.8 * y * eB;
      return { x: gx, y: gy };
    },
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lossToRgb(normalized: number): [number, number, number] {
  const t = Math.max(0, Math.min(1, normalized));
  if (t < 0.28) {
    const k = t / 0.28;
    return [Math.round(lerp(5, 8, k)), Math.round(lerp(58, 42, k)), Math.round(lerp(56, 86, k))];
  }
  if (t < 0.58) {
    const k = (t - 0.28) / 0.3;
    return [Math.round(lerp(8, 38, k)), Math.round(lerp(42, 24, k)), Math.round(lerp(86, 108, k))];
  }
  if (t < 0.84) {
    const k = (t - 0.58) / 0.26;
    return [
      Math.round(lerp(38, 128, k)),
      Math.round(lerp(24, 38, k)),
      Math.round(lerp(108, 86, k)),
    ];
  }
  const k = (t - 0.84) / 0.16;
  return [Math.round(lerp(128, 224, k)), Math.round(lerp(38, 118, k)), Math.round(lerp(86, 48, k))];
}

function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function worldToScreen(p: Point2D, hole: LandscapeHole, width: number, height: number): Point2D {
  const u = (p.x - hole.domain.xMin) / (hole.domain.xMax - hole.domain.xMin);
  const v = 1 - (p.y - hole.domain.yMin) / (hole.domain.yMax - hole.domain.yMin);
  return { x: u * width, y: v * height };
}

function screenToWorld(p: Point2D, hole: LandscapeHole, width: number, height: number): Point2D {
  const u = p.x / width;
  const v = 1 - p.y / height;
  return {
    x: hole.domain.xMin + u * (hole.domain.xMax - hole.domain.xMin),
    y: hole.domain.yMin + v * (hole.domain.yMax - hole.domain.yMin),
  };
}

function buildHeatmapCanvas(hole: LandscapeHole, width: number, height: number): HTMLCanvasElement {
  const off = document.createElement("canvas");
  off.width = width;
  off.height = height;
  const ctx = off.getContext("2d");
  if (!ctx) return off;

  const img = ctx.createImageData(width, height);
  const data = img.data;
  const minLoss = hole.loss(hole.globalMin.x, hole.globalMin.y);
  const span = Math.max(0.5, hole.maxLossDisplay - minLoss);
  const field = new Float32Array(width * height);

  for (let py = 0; py < height; py += 1) {
    const wy = hole.domain.yMax - (py / (height - 1)) * (hole.domain.yMax - hole.domain.yMin);
    for (let px = 0; px < width; px += 1) {
      const wx = hole.domain.xMin + (px / (width - 1)) * (hole.domain.xMax - hole.domain.xMin);
      const val = hole.loss(wx, wy) - minLoss;
      const norm = Math.log1p(Math.max(0, val) * 1.45) / Math.log1p(span * 1.45);
      field[py * width + px] = norm;
      const [r, g, b] = lossToRgb(norm);
      const idx = (py * width + px) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  // Crisp topographic contour bands in cyan/slate
  const levels = 14;
  for (let py = 1; py < height - 1; py += 1) {
    for (let px = 1; px < width - 1; px += 1) {
      const i = py * width + px;
      const band = Math.floor(field[i] * levels);
      const rightBand = Math.floor(field[i + 1] * levels);
      const downBand = Math.floor(field[i + width] * levels);
      if (band !== rightBand || band !== downBand) {
        const idx = i * 4;
        data[idx] = Math.min(255, data[idx] + 34);
        data[idx + 1] = Math.min(255, data[idx + 1] + 58);
        data[idx + 2] = Math.min(255, data[idx + 2] + 68);
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return off;
}

function makeInitialSnapshot(hole: LandscapeHole): SimSnapshot {
  return {
    pos: { ...hole.start },
    vel: { x: 0, y: 0 },
    trail: [{ ...hole.start }],
    strokes: 0,
    status: "ready",
    message: "Tune η, β, and kick angle — then fire PUTT to roll toward global min L*.",
  };
}

function formatStrokeScore(strokes: number, par: number): string {
  const diff = strokes - par;
  if (diff <= -2) return "EAGLE";
  if (diff === -1) return "BIRDIE";
  if (diff === 0) return "PAR";
  if (diff === 1) return "BOGEY";
  return `+${diff} OVER`;
}

function stepPhysics(
  pos: Point2D,
  vel: Point2D,
  hole: LandscapeHole,
  lr: number,
  momentum: number,
): { pos: Point2D; vel: Point2D; status: HoleStatus | null } {
  const g = hole.grad(pos.x, pos.y);
  const nextVel = {
    x: momentum * vel.x - lr * g.x,
    y: momentum * vel.y - lr * g.y,
  };
  const nextPos = {
    x: pos.x + nextVel.x,
    y: pos.y + nextVel.y,
  };

  const outX =
    nextPos.x < hole.domain.xMin - DIVERGE_MARGIN || nextPos.x > hole.domain.xMax + DIVERGE_MARGIN;
  const outY =
    nextPos.y < hole.domain.yMin - DIVERGE_MARGIN || nextPos.y > hole.domain.yMax + DIVERGE_MARGIN;
  const nextLoss = hole.loss(nextPos.x, nextPos.y);

  if (
    !Number.isFinite(nextPos.x) ||
    !Number.isFinite(nextPos.y) ||
    !Number.isFinite(nextLoss) ||
    outX ||
    outY ||
    nextLoss > DIVERGE_LOSS_LIMIT
  ) {
    return { pos: nextPos, vel: nextVel, status: "diverged" };
  }

  if (distance(nextPos, hole.globalMin) <= hole.captureRadius) {
    return { pos: nextPos, vel: { x: 0, y: 0 }, status: "converged" };
  }

  return { pos: nextPos, vel: nextVel, status: null };
}

export function LossLandscapeGolf() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heatmapRef = useRef<{ holeId: string; canvas: HTMLCanvasElement } | null>(null);
  const rafRef = useRef<number | null>(null);
  const remainingStepsRef = useRef(0);
  const liveRef = useRef<SimSnapshot>(makeInitialSnapshot(HOLES[0]));

  const prefersReducedMotion = usePrefersReducedMotion();
  const isViewportActive = useViewportActive(containerRef);

  const [holeIndex, setHoleIndex] = useState(0);
  const hole = HOLES[holeIndex];

  const [learningRate, setLearningRate] = useState(hole.defaultLr);
  const [momentum, setMomentum] = useState(hole.defaultMomentum);
  const [angleDeg, setAngleDeg] = useState(hole.defaultAngleDeg);
  const [snapshot, setSnapshot] = useState<SimSnapshot>(() => makeInitialSnapshot(hole));
  const [divergenceFlash, setDivergenceFlash] = useState(false);

  const currentLoss = useMemo(
    () => hole.loss(snapshot.pos.x, snapshot.pos.y) - hole.loss(hole.globalMin.x, hole.globalMin.y),
    [hole, snapshot.pos.x, snapshot.pos.y],
  );
  const gradNorm = useMemo(() => {
    const g = hole.grad(snapshot.pos.x, snapshot.pos.y);
    return Math.hypot(g.x, g.y);
  }, [hole, snapshot.pos.x, snapshot.pos.y]);

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    remainingStepsRef.current = 0;
  }, []);

  const drawScene = useCallback(
    (state: SimSnapshot) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
      const targetW = Math.round(CANVAS_LOGICAL_WIDTH * dpr);
      const targetH = Math.round(CANVAS_LOGICAL_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      if (!heatmapRef.current || heatmapRef.current.holeId !== hole.id) {
        heatmapRef.current = {
          holeId: hole.id,
          canvas: buildHeatmapCanvas(hole, CANVAS_LOGICAL_WIDTH, CANVAS_LOGICAL_HEIGHT),
        };
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.drawImage(heatmapRef.current.canvas, 0, 0, CANVAS_LOGICAL_WIDTH, CANVAS_LOGICAL_HEIGHT);

      // Subtle coordinate crosshair grid
      ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i += 1) {
        const gx = (CANVAS_LOGICAL_WIDTH / 6) * i;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, CANVAS_LOGICAL_HEIGHT);
        ctx.stroke();
      }
      for (let j = 1; j < 4; j += 1) {
        const gy = (CANVAS_LOGICAL_HEIGHT / 4) * j;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(CANVAS_LOGICAL_WIDTH, gy);
        ctx.stroke();
      }

      // Draw local minimum trap marker
      if (hole.trap) {
        const trapPt = worldToScreen(hole.trap, hole, CANVAS_LOGICAL_WIDTH, CANVAS_LOGICAL_HEIGHT);
        ctx.strokeStyle = "rgba(244, 63, 94, 0.72)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(trapPt.x, trapPt.y, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "rgba(244, 63, 94, 0.9)";
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText("LOCAL TRAP", trapPt.x, trapPt.y + 28);
      }

      // Draw global minimum target flag
      const goalPt = worldToScreen(
        hole.globalMin,
        hole,
        CANVAS_LOGICAL_WIDTH,
        CANVAS_LOGICAL_HEIGHT,
      );
      ctx.fillStyle = "rgba(16, 185, 129, 0.22)";
      ctx.beginPath();
      ctx.arc(goalPt.x, goalPt.y, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#10B981";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(goalPt.x, goalPt.y, 8, 0, Math.PI * 2);
      ctx.stroke();

      // Flag pole & pennant
      ctx.beginPath();
      ctx.moveTo(goalPt.x, goalPt.y);
      ctx.lineTo(goalPt.x, goalPt.y - 24);
      ctx.stroke();

      ctx.fillStyle = "#10B981";
      ctx.beginPath();
      ctx.moveTo(goalPt.x, goalPt.y - 24);
      ctx.lineTo(goalPt.x + 14, goalPt.y - 19);
      ctx.lineTo(goalPt.x, goalPt.y - 14);
      ctx.closePath();
      ctx.fill();

      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = "center";
      ctx.fillStyle = "#10B981";
      ctx.fillText(`L* PAR ${hole.par}`, goalPt.x, goalPt.y + 22);

      // Draw optimizer trail
      if (state.trail.length > 1) {
        ctx.strokeStyle = state.status === "diverged" ? "#F43F5E" : "#00E5FF";
        ctx.lineWidth = 2.4;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.beginPath();
        state.trail.forEach((pt, idx) => {
          const sp = worldToScreen(pt, hole, CANVAS_LOGICAL_WIDTH, CANVAS_LOGICAL_HEIGHT);
          if (idx === 0) ctx.moveTo(sp.x, sp.y);
          else ctx.lineTo(sp.x, sp.y);
        });
        ctx.stroke();

        // Trail dots
        for (let i = 0; i < state.trail.length - 1; i += 3) {
          const sp = worldToScreen(
            state.trail[i],
            hole,
            CANVAS_LOGICAL_WIDTH,
            CANVAS_LOGICAL_HEIGHT,
          );
          ctx.fillStyle = "rgba(0, 229, 255, 0.5)";
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw ball + aim vector
      const ballPt = worldToScreen(state.pos, hole, CANVAS_LOGICAL_WIDTH, CANVAS_LOGICAL_HEIGHT);
      const clampedX = Math.max(8, Math.min(CANVAS_LOGICAL_WIDTH - 8, ballPt.x));
      const clampedY = Math.max(8, Math.min(CANVAS_LOGICAL_HEIGHT - 8, ballPt.y));

      if (state.status !== "converged" && state.status !== "diverged") {
        const rad = (angleDeg * Math.PI) / 180;
        const aimLen = 28 + learningRate * 110;
        const ax = clampedX + Math.cos(rad) * aimLen;
        const ay = clampedY - Math.sin(rad) * aimLen;

        ctx.strokeStyle = "rgba(245, 158, 11, 0.9)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(clampedX, clampedY);
        ctx.lineTo(ax, ay);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#F59E0B";
        ctx.beginPath();
        ctx.arc(ax, ay, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      if (state.status === "diverged") {
        ctx.strokeStyle = "#F43F5E";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(clampedX, clampedY, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#F43F5E";
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText("NaN BOOM", clampedX, clampedY - 26);
      }

      // Ball body
      ctx.fillStyle = state.status === "converged" ? "#10B981" : "#FFFFFF";
      ctx.strokeStyle = state.status === "diverged" ? "#F43F5E" : "#00E5FF";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(clampedX, clampedY, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    },
    [angleDeg, hole, learningRate],
  );

  useEffect(() => {
    drawScene(snapshot);
  }, [drawScene, snapshot]);

  const finishBurst = useCallback(
    (state: SimSnapshot): SimSnapshot => {
      if (state.status === "converged" || state.status === "diverged") {
        return state;
      }
      const g = hole.grad(state.pos.x, state.pos.y);
      const speed = Math.hypot(state.vel.x, state.vel.y);
      const gMag = Math.hypot(g.x, g.y);
      const nearTrap = hole.trap ? distance(state.pos, hole.trap) < 0.32 : false;

      if (nearTrap && speed < 0.04 && gMag < 0.45) {
        return {
          ...state,
          status: "trapped",
          message:
            "Stalled in local trap — increase β momentum or steer kick angle out of the well.",
        };
      }

      return {
        ...state,
        status: "ready",
        message: `Stroke ${state.strokes} settled at L=${Math.max(
          0,
          hole.loss(state.pos.x, state.pos.y) - hole.loss(hole.globalMin.x, hole.globalMin.y),
        ).toFixed(3)}. Aim next putt.`,
      };
    },
    [hole],
  );

  const runInstantBurst = useCallback(
    (startState: SimSnapshot, steps: number) => {
      let cur = startState;
      for (let i = 0; i < steps; i += 1) {
        const res = stepPhysics(cur.pos, cur.vel, hole, learningRate, momentum);
        const trail = [...cur.trail, res.pos].slice(-220);
        if (res.status === "diverged") {
          setDivergenceFlash(true);
          cur = {
            pos: res.pos,
            vel: { x: 0, y: 0 },
            trail,
            strokes: cur.strokes,
            status: "diverged",
            message: "Overshot to NaN — gradient exploded! Lower η or β and reset.",
          };
          break;
        }
        if (res.status === "converged") {
          cur = {
            pos: res.pos,
            vel: { x: 0, y: 0 },
            trail,
            strokes: cur.strokes,
            status: "converged",
            message: `Converged to L* in ${cur.strokes} strokes (${formatStrokeScore(cur.strokes, hole.par)})!`,
          };
          break;
        }
        cur = { ...cur, pos: res.pos, vel: res.vel, trail };
      }
      const finalized = finishBurst(cur);
      liveRef.current = finalized;
      setSnapshot(finalized);
    },
    [finishBurst, hole, learningRate, momentum],
  );

  // When scrolled offscreen or tab hidden mid-roll, finalize remaining steps so status never sticks on "rolling"
  useEffect(() => {
    if (!isViewportActive && (rafRef.current !== null || liveRef.current.status === "rolling")) {
      const remaining = remainingStepsRef.current;
      stopAnimation();
      if (liveRef.current.status === "rolling") {
        runInstantBurst(liveRef.current, Math.max(0, remaining));
      }
    }
  }, [isViewportActive, runInstantBurst, stopAnimation]);

  useEffect(() => stopAnimation, [stopAnimation]);

  function applyHole(nextIndex: number) {
    stopAnimation();
    const nextHole = HOLES[nextIndex];
    const fresh = makeInitialSnapshot(nextHole);
    liveRef.current = fresh;
    setHoleIndex(nextIndex);
    setLearningRate(nextHole.defaultLr);
    setMomentum(nextHole.defaultMomentum);
    setAngleDeg(nextHole.defaultAngleDeg);
    setDivergenceFlash(false);
    setSnapshot(fresh);
  }

  function handleReset() {
    stopAnimation();
    const fresh = makeInitialSnapshot(hole);
    liveRef.current = fresh;
    setDivergenceFlash(false);
    setSnapshot(fresh);
  }

  function handleSingleStep() {
    if (snapshot.status === "converged" || snapshot.status === "diverged") return;
    stopAnimation();
    const base = liveRef.current;
    const result = stepPhysics(base.pos, base.vel, hole, learningRate, momentum);
    const nextTrail = [...base.trail, result.pos].slice(-220);
    const nextStrokes = base.strokes + 1;
    let nextState: SimSnapshot;

    if (result.status === "diverged") {
      setDivergenceFlash(true);
      nextState = {
        pos: result.pos,
        vel: { x: 0, y: 0 },
        trail: nextTrail,
        strokes: nextStrokes,
        status: "diverged",
        message: "Gradient exploded past domain bounds — lower η or β and reset.",
      };
    } else if (result.status === "converged") {
      nextState = {
        pos: result.pos,
        vel: { x: 0, y: 0 },
        trail: nextTrail,
        strokes: nextStrokes,
        status: "converged",
        message: `Sunk L* in ${nextStrokes} (${formatStrokeScore(nextStrokes, hole.par)})!`,
      };
    } else {
      nextState = {
        pos: result.pos,
        vel: result.vel,
        trail: nextTrail,
        strokes: nextStrokes,
        status: "ready",
        message: `Single gradient step complete (stroke ${nextStrokes}).`,
      };
    }
    liveRef.current = nextState;
    setSnapshot(nextState);
  }

  function handlePutt() {
    if (snapshot.status === "converged" || snapshot.status === "diverged") return;
    stopAnimation();

    const rad = (angleDeg * Math.PI) / 180;
    const impulse = learningRate * 1.15;
    const initialVel = {
      x: liveRef.current.vel.x + Math.cos(rad) * impulse,
      y: liveRef.current.vel.y + Math.sin(rad) * impulse,
    };

    const started: SimSnapshot = {
      ...liveRef.current,
      vel: initialVel,
      strokes: liveRef.current.strokes + 1,
      status: "rolling",
      message: `Rolling stroke ${liveRef.current.strokes + 1} (η=${learningRate.toFixed(2)}, β=${momentum.toFixed(2)})...`,
    };
    liveRef.current = started;

    if (prefersReducedMotion || !isViewportActive) {
      runInstantBurst(started, BURST_STEPS);
      return;
    }

    setSnapshot(started);
    remainingStepsRef.current = BURST_STEPS;

    const tick = () => {
      if (remainingStepsRef.current <= 0) {
        rafRef.current = null;
        const finalized = finishBurst(liveRef.current);
        liveRef.current = finalized;
        setSnapshot(finalized);
        return;
      }
      remainingStepsRef.current -= 1;
      const cur = liveRef.current;
      const res = stepPhysics(cur.pos, cur.vel, hole, learningRate, momentum);
      const trail = [...cur.trail, res.pos].slice(-220);

      if (res.status === "diverged") {
        setDivergenceFlash(true);
        const blown: SimSnapshot = {
          pos: res.pos,
          vel: { x: 0, y: 0 },
          trail,
          strokes: cur.strokes,
          status: "diverged",
          message: "Overshot to NaN — gradient exploded! Lower η or β and reset.",
        };
        liveRef.current = blown;
        setSnapshot(blown);
        rafRef.current = null;
        remainingStepsRef.current = 0;
        return;
      }

      if (res.status === "converged") {
        const won: SimSnapshot = {
          pos: res.pos,
          vel: { x: 0, y: 0 },
          trail,
          strokes: cur.strokes,
          status: "converged",
          message: `Converged to L* in ${cur.strokes} strokes (${formatStrokeScore(cur.strokes, hole.par)})!`,
        };
        liveRef.current = won;
        setSnapshot(won);
        rafRef.current = null;
        remainingStepsRef.current = 0;
        return;
      }

      const next: SimSnapshot = {
        ...cur,
        pos: res.pos,
        vel: res.vel,
        trail,
      };
      liveRef.current = next;
      setSnapshot(next);
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }

  function handleCanvasAim(event: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = ((event.clientX - rect.left) / rect.width) * CANVAS_LOGICAL_WIDTH;
    const sy = ((event.clientY - rect.top) / rect.height) * CANVAS_LOGICAL_HEIGHT;
    const targetWorld = screenToWorld(
      { x: sx, y: sy },
      hole,
      CANVAS_LOGICAL_WIDTH,
      CANVAS_LOGICAL_HEIGHT,
    );
    const deg =
      (Math.atan2(targetWorld.y - snapshot.pos.y, targetWorld.x - snapshot.pos.x) * 180) / Math.PI;
    setAngleDeg(Math.round(deg / 5) * 5);
  }

  const statusBadgeColor =
    snapshot.status === "converged"
      ? "text-[#10B981]"
      : snapshot.status === "diverged"
        ? "text-rose-400"
        : snapshot.status === "trapped"
          ? "text-amber-400"
          : "text-[#00E5FF]";

  return (
    <div
      ref={containerRef}
      className="rounded-xl border border-slate-800 bg-[#0B1120] p-5 text-slate-100 sm:p-6"
    >
      {/* Header & Hole Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <p className="font-mono text-[11px] tracking-widest text-[#00E5FF] uppercase">
            {"OPTIMIZATION LAB // LOSS LANDSCAPE GOLF"}
          </p>
          <h3 className="mt-1 text-lg font-bold text-white">
            {hole.name}{" "}
            <span className="font-mono text-xs font-normal text-slate-400">— {hole.subtitle}</span>
          </h3>
        </div>

        <fieldset className="flex flex-wrap items-center gap-1.5" aria-label="Select hole">
          {HOLES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => applyHole(idx)}
              aria-pressed={idx === holeIndex}
              className={`cursor-pointer rounded-md border px-2.5 py-1.5 font-mono text-xs font-semibold transition ${
                idx === holeIndex
                  ? "border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]"
                  : "border-slate-700 bg-[#070B14] text-slate-300 hover:border-slate-500"
              }`}
            >
              {item.code}: {item.name.split(" ")[0]}
            </button>
          ))}
        </fieldset>
      </div>

      {/* Telemetry Row */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">STROKES / PAR</div>
          <div className="mt-0.5 font-mono text-base font-bold text-white">
            {snapshot.strokes} <span className="text-slate-500">/</span>{" "}
            <span className="text-[#10B981]">{hole.par}</span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">LOSS ΔL(θ)</div>
          <div className="mt-0.5 font-mono text-base font-bold text-[#00E5FF]">
            {Number.isFinite(currentLoss) ? Math.max(0, currentLoss).toFixed(3) : "NaN"}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">GRAD ‖∇L‖</div>
          <div className="mt-0.5 font-mono text-base font-bold text-[#C4B5FD]">
            {Number.isFinite(gradNorm) ? gradNorm.toFixed(2) : "∞"}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">STATUS</div>
          <div className={`mt-0.5 font-mono text-xs font-bold uppercase ${statusBadgeColor}`}>
            {snapshot.status === "converged"
              ? formatStrokeScore(snapshot.strokes, hole.par)
              : snapshot.status}
          </div>
        </div>
      </div>

      {/* Canvas2D Contour Surface */}
      <div
        className={`mt-4 overflow-hidden rounded-xl border bg-[#070B14] ${
          divergenceFlash ? "border-rose-500/80" : "border-slate-800"
        }`}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_LOGICAL_WIDTH}
          height={CANVAS_LOGICAL_HEIGHT}
          onClick={handleCanvasAim}
          role="img"
          aria-label={`Loss landscape contour map for ${hole.name}. Click anywhere to aim the optimizer ball toward the global minimum.`}
          className="block h-auto w-full cursor-crosshair"
        />
      </div>

      {/* Controls */}
      <div className="mt-4 grid gap-4 rounded-lg border border-slate-800 bg-[#070B14] p-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <div className="flex items-center justify-between font-mono text-[11px] text-slate-300">
              <span>Learning Rate (η)</span>
              <span className="font-bold text-[#00E5FF]">{learningRate.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.01}
              max={0.35}
              step={0.01}
              value={learningRate}
              onChange={(e) => setLearningRate(Number(e.target.value))}
              aria-label="Learning rate"
              className="mt-1.5 w-full accent-[#00E5FF]"
            />
          </label>

          <label className="block">
            <div className="flex items-center justify-between font-mono text-[11px] text-slate-300">
              <span>Momentum (β)</span>
              <span className="font-bold text-[#C4B5FD]">{momentum.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.95}
              step={0.05}
              value={momentum}
              onChange={(e) => setMomentum(Number(e.target.value))}
              aria-label="Momentum"
              className="mt-1.5 w-full accent-[#8B5CF6]"
            />
          </label>

          <label className="block">
            <div className="flex items-center justify-between font-mono text-[11px] text-slate-300">
              <span>Kick Angle</span>
              <span className="font-bold text-amber-400">{angleDeg}°</span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              step={5}
              value={angleDeg}
              onChange={(e) => setAngleDeg(Number(e.target.value))}
              aria-label="Kick angle"
              className="mt-1.5 w-full accent-amber-400"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePutt}
            disabled={
              snapshot.status === "rolling" ||
              snapshot.status === "converged" ||
              snapshot.status === "diverged"
            }
            className="cursor-pointer rounded-md border border-[#10B981]/60 bg-[#10B981]/20 px-4 py-2 font-mono text-xs font-bold text-[#10B981] transition hover:bg-[#10B981]/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            PUTT / STEP
          </button>
          <button
            type="button"
            onClick={handleSingleStep}
            disabled={
              snapshot.status === "rolling" ||
              snapshot.status === "converged" ||
              snapshot.status === "diverged"
            }
            className="cursor-pointer rounded-md border border-[#00E5FF]/50 bg-[#00E5FF]/10 px-3 py-2 font-mono text-xs font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            1 Step
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="cursor-pointer rounded-md border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-200 transition hover:border-slate-500"
          >
            Reset Hole
          </button>
        </div>
      </div>

      <p className="mt-3 font-mono text-xs text-slate-300" aria-live="polite">
        {snapshot.message}
      </p>
    </div>
  );
}
