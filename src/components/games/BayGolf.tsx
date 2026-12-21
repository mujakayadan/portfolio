import { useEffect, useMemo, useRef, useState } from "react";
import { cartography, paintRound } from "./bayMap";
import {
  aim,
  bearing,
  type Course,
  distance,
  type Grid,
  height,
  type Point2D,
  readGrid,
  type Shot,
  shoot,
  width,
} from "./golfPhysics";
import { type GolfOptions, OptimizerBar } from "./OptimizerBar";
import { type Memory, methods, type Projection } from "./optimizer";
import { usePrefersReducedMotion, useViewportActive } from "./useViewportActive";
import "../../styles/bay-golf.css";

export function BayGolf({
  course,
  next,
  options,
}: {
  course: Course;
  options: GolfOptions;
  next: () => void;
}) {
  const [grid, setGrid] = useState<Grid>();
  const [failed, fail] = useState(false);
  const [retry, load] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function fetchMap() {
      try {
        const res = await fetch(`/terrain/${course.id}.bin`, {
          signal: controller.signal,
          cache: retry ? "reload" : "default",
        });
        if (!res.ok) throw new Error("Terrain unavailable");
        const map = readGrid(await res.arrayBuffer(), course);
        if (!controller.signal.aborted) setGrid(map);
      } catch {
        if (!controller.signal.aborted) fail(true);
      }
    }
    void fetchMap();
    return () => controller.abort();
  }, [course, retry]);
  if (failed)
    return (
      <div role="alert" className="bay-load">
        Couldn’t load the elevation map.{" "}
        <button
          type="button"
          onClick={() => {
            fail(false);
            load((n) => n + 1);
          }}
        >
          Try again
        </button>
      </div>
    );
  if (!grid)
    return (
      <p className="bay-load" role="status">
        Loading {course.name} elevations…
      </p>
    );
  return <Round grid={grid} options={options} next={next} />;
}

function Profile({ grid, from }: { grid: Grid; from: Point2D }) {
  const z = Array.from({ length: 101 }, (_, i) =>
    grid.elevation({
      x: from.x + ((grid.cup.x - from.x) * i) / 100,
      y: from.y + ((grid.cup.y - from.y) * i) / 100,
    }),
  );
  const top = Math.max(20, ...z);
  const points = z.map((v, i) => `${i * 2},${36 - (v / top) * 32}`).join(" ");
  const delta = Math.round(z[100] - z[0]);
  return (
    <div className="bay-profile">
      <div>
        Direct line to flag{" "}
        <strong>
          {delta > 0 ? "+" : ""}
          {delta} m
        </strong>
      </div>
      <svg viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">
        <polygon points={`0,40 ${points} 200,40`} fill="#47d3bb26" />
        <polyline points={points} stroke="#64edda" strokeWidth="1.3" fill="none" />
        <circle cx="1.8" cy={36 - (z[0] / top) * 32} r="2" fill="white" />
        <circle cx="198" cy={36 - (z[100] / top) * 32} r="2" fill="#ff66a7" />
      </svg>
    </div>
  );
}

function rest(shot: Shot) {
  if (shot.outcome === "water" || shot.outcome === "outside") return shot.path[0];
  return shot.path[shot.path.length - 1];
}
function score(strokes: number, par: number) {
  if (strokes === 1) return "Hole in one!";
  if (strokes === par) return "Par!";
  if (strokes === par - 1) return "Birdie!";
  if (strokes === par - 2) return "Eagle!";
  return `${(strokes > par ? "+" : "") + (strokes - par)} to par.`;
}
const metersAway = (grid: Grid, p: Point2D) => Math.round(distance(p, grid.cup) * grid.meters);

function Round({ grid, next, options }: { grid: Grid; options: GolfOptions; next: () => void }) {
  const { tee, cup, course } = grid;
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const active = useViewportActive(board);
  const reduced = usePrefersReducedMotion();
  const defaults = { rate: 0.22, momentum: 0.8, angle: bearing(tee, cup) };
  const [tuning, adjust] = useState(defaults);
  const [history, record] = useState<Shot[]>([]);
  const [rolling, roll] = useState<Shot | null>(null);
  const [frame, advance] = useState(0);
  const [compact, resize] = useState(false);
  const last = history.at(-1);
  const start = last ? rest(last) : tee;
  const won = last?.outcome === "sunk";
  const ball = rolling ? rolling.path[frame] : start;
  const { method, compare, decay } = options;
  const [memory, remember] = useState<Memory>();
  const preview = useMemo(
    () => shoot(grid, start, tuning, false, { method, memory, decay }),
    [grid, start, tuning, method, memory, decay],
  );
  const paths = useMemo<Projection[]>(() => {
    if (!compare || rolling || won) return [];
    return methods.map((name) => {
      const shot =
        name === method ? preview : shoot(grid, start, tuning, false, { method: name, decay });
      const result =
        shot.outcome === "rest"
          ? `${metersAway(grid, rest(shot))} m`
          : shot.outcome === "sunk"
            ? "In!"
            : shot.outcome === "water"
              ? "Water"
              : "Out";
      return { method: name, path: shot.path, result };
    });
  }, [compare, rolling, won, method, preview, grid, start, tuning, decay]);
  const strokes = history.length + (rolling ? 1 : 0);

  useEffect(() => {
    if (!canvas.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([e]) => resize(e.contentRect.width < 520));
    observer.observe(canvas.current);
    return () => observer.disconnect();
  }, []);
  const base = useMemo(
    () => (typeof document === "undefined" ? null : cartography(grid, compact)),
    [grid, compact],
  );
  useEffect(() => {
    if (!canvas.current || !base) return;
    const trail = history.slice(-6);
    if (rolling)
      trail.push({ ...rolling, outcome: "rest", path: rolling.path.slice(0, frame + 1) });
    paintRound(
      canvas.current,
      base,
      ball,
      trail,
      rolling || won ? null : preview,
      won,
      paths,
      method,
    );
  }, [ball, base, frame, history, preview, rolling, won, paths, method]);

  useEffect(() => {
    if (!rolling) return;
    const finish = () => {
      record((list) => [...list, rolling]);
      if (rolling.outcome === "rest") remember(rolling.memory);
      roll(null);
    };
    if (reduced || !active) {
      finish();
      return;
    }
    const begin = performance.now();
    let id = 0;
    const tick = (time: number) => {
      const index = Math.floor((time - begin) / 42);
      if (index >= rolling.path.length) finish();
      else {
        advance(Math.max(0, index));
        id = requestAnimationFrame(tick);
      }
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [rolling, active, reduced]);

  function putt(single = false) {
    if (won || rolling) return;
    advance(0);
    roll(single ? shoot(grid, start, tuning, true, { method, decay, memory }) : preview);
  }
  const slope = grid.slope(ball);
  const remaining = metersAway(grid, ball);
  const feedback = won
    ? `${score(strokes, course.par)} ${course.cup[0]} in ${strokes} ${strokes === 1 ? "stroke" : "strokes"}.`
    : rolling
      ? "Rolling…"
      : last?.outcome === "water"
        ? "Splash! Stroke counted. Try again from dry land."
        : last?.outcome === "outside"
          ? "Out of bounds. Replay from the last lie."
          : last
            ? `${remaining.toLocaleString("en-US")} m left. Adjust the next shot or tap the map to aim.`
            : course.id === "tam"
              ? "Aim along the ridge. Too far south and the valley takes over."
              : "Tap the map to aim and set power. Use 1 Step to follow the slope without a kick.";
  return (
    <>
      <OptimizerBar
        terrain
        options={options}
        paths={paths}
        disabled={!!rolling || won}
        resetMemory={() => remember(undefined)}
      />
      <div className="bay-round" ref={board}>
        <div className="bay-field">
          <canvas
            ref={canvas}
            width={width * 2}
            height={height * 2}
            role="img"
            aria-label={`${course.name} elevation map. Putt from ${course.tee[0]} to ${course.cup[0]}. Aim on the map or use the sliders.`}
            onClick={(e) => {
              if (rolling || won) return;
              const r = e.currentTarget.getBoundingClientRect();
              const target = {
                x: ((e.clientX - r.left) * width) / r.width,
                y: ((e.clientY - r.top) * height) / r.height,
              };
              // The pennant and pole are part of the aim target, particularly on touch screens.
              const scale = compact ? 1.35 : 1;
              const onFlag =
                distance(target, cup) <= 12 * scale ||
                (target.x >= cup.x - 5 * scale &&
                  target.x <= cup.x + 22 * scale &&
                  target.y >= cup.y - 32 * scale &&
                  target.y <= cup.y);
              adjust(aim(start, onFlag ? cup : target, tuning.momentum));
            }}
          />
          <div className="bay-stats">
            <div>
              Strokes{" "}
              <b>
                {strokes} / {course.par}
              </b>
            </div>
            <div>
              Elevation <b>{Math.round(grid.elevation(ball))} m</b>
            </div>
            <div>
              Grade <b>{(100 * Math.hypot(slope.x, slope.y)).toFixed(1)}%</b>
            </div>
            <div>
              To flag{" "}
              <b>
                {!compare && remaining >= 1000
                  ? `${(remaining / 1000).toFixed(2)} km`
                  : `${remaining} m`}
              </b>
            </div>
          </div>
        </div>
        <div className="bay-controls">
          <Profile grid={grid} from={start} />
          <div className="bay-tuning">
            {(
              [
                ["rate", "Learning rate", "η", 0.01, 0.35, 0.01],
                ["momentum", method === "Momentum" ? "Momentum" : "Ball roll", "β", 0, 0.95, 0.05],
                ["angle", "Kick angle", "θ", -180, 180, 1],
              ] as const
            ).map(([key, label, glyph, min, max, step]) => (
              <label key={key}>
                <span>
                  {label} <i>{glyph}</i>
                </span>
                <strong>{key === "angle" ? `${tuning.angle}°` : tuning[key].toFixed(2)}</strong>
                <input
                  type="range"
                  aria-label={label}
                  min={min}
                  max={max}
                  step={step}
                  disabled={!!rolling || won}
                  value={tuning[key]}
                  onChange={(e) => adjust({ ...tuning, [key]: Number(e.target.value) })}
                />
              </label>
            ))}
          </div>
          <div className="bay-buttons">
            <button
              className="strike"
              type="button"
              disabled={!!rolling}
              onClick={() => (won ? next() : putt())}
            >
              {won ? "Next hole →" : rolling ? "Rolling…" : "Putt ↗"}
            </button>
            <button
              type="button"
              title="One optimizer step without a kick"
              disabled={!!rolling || won}
              onClick={() => putt(true)}
            >
              1 Step
            </button>
            <button
              type="button"
              onClick={() => {
                roll(null);
                record([]);
                remember(undefined);
                adjust(defaults);
              }}
            >
              Reset Hole
            </button>
          </div>
          <p role="status">{feedback}</p>
        </div>
        <div className="bay-credit">
          <span>
            <a href="https://www.usgs.gov/3dep-product-news" target="_blank" rel="noreferrer">
              USGS 3DEP ↗
            </a>{" "}
            · {grid.meters} m grid · {course.contours} m contours
          </span>
          <span>Elevation drives the gradient. Sea level is out of play.</span>
        </div>
      </div>
    </>
  );
}
