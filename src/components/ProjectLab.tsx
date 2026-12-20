import { useEffect, useRef, useState } from "react";
import type { YarbaProject } from "../types/yarba";
import { CALL_EVENT_NAME, type Tour, tours } from "./chat/types";
import "../styles/lab.css";

const cells = Array.from({ length: 60 * 32 }, (_, i) => {
  const x = i % 60,
    y = Math.floor(i / 60);
  const seed = Math.sin((i + 2) * 93.89) * 3154;
  return {
    x,
    y,
    noise: seed - Math.floor(seed),
    opening: (x >= 14 && x <= 23 && y >= 8) || (x >= 36 && x <= 51 && y >= 7 && y <= 18),
  };
});

function Scan() {
  const [noise, setNoise] = useState(25);
  const [show, setShow] = useState(true);
  const visible = cells.filter((cell) => !cell.opening && cell.noise >= noise / 100);
  const counts = new Uint8Array(60);
  for (const { x, y } of visible) if (y >= 8) counts[x]++;
  const door = counts.findIndex(
    (_, i) => i <= 50 && counts.slice(i, i + 10).every((count) => count === 0),
  );
  return (
    <>
      <div>
        <h3>Find the doorway</h3>
        <p>
          Drop returns from a simulated wall scan. A doorway should leave ten empty columns all the
          way down to the floor. How much can you remove before the detector gets it wrong?
        </p>
        <label>
          Missing returns · {noise}%
          <input
            type="range"
            min="0"
            max="100"
            value={noise}
            onChange={(e) => setNoise(+e.target.value)}
          />
        </label>
        <label>
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show
          detector
        </label>
      </div>
      <div>
        <svg viewBox="0 0 560 320" role="img" aria-label="Wall scan with a doorway and a window">
          <defs>
            <pattern id="survey" width="18" height="18" patternUnits="userSpaceOnUse">
              <path d="M0 18V0H18" stroke="#233649" fill="none" />
            </pattern>
          </defs>
          <rect width="560" height="320" rx="12" fill="url(#survey)" />
          <g transform="translate(15 33) skewY(-3)">
            <path
              d={visible
                .map(
                  ({ x, y, noise: offset }) =>
                    "M" +
                    (x * 9 + offset * 3).toFixed(1) +
                    " " +
                    (y * 8 + offset * 3).toFixed(1) +
                    "h.1",
                )
                .join("")}
              strokeLinecap="round"
              strokeWidth="3.5"
              stroke="#67dff8"
            />
            <path d="M0 257H540" stroke="#7598b3" />
            {show && door >= 0 && (
              <rect
                x={door * 9 - 3}
                y="61"
                width="90"
                height="195"
                stroke="#68ffd5"
                strokeWidth="2"
                fill="#68ffd522"
              />
            )}
          </g>
        </svg>
        <output>
          {visible.length} points{" "}
          {show && (door === 14 ? "· Door located" : door < 0 ? "· No match" : "· False detection")}
        </output>
      </div>
    </>
  );
}

function Career({ projects }: { projects: YarbaProject[] }) {
  const [job, setJob] = useState("Python FastAPI MongoDB backend");
  const words = new Set(job.toLowerCase().match(/[a-z0-9+#]{2,}/g) ?? []);
  const ranked = projects
    .flatMap((project) =>
      project.bullet_points.map((point) => {
        const tokens = new Set(point.toLowerCase().match(/[a-z0-9+#]{2,}/g));
        const hits = [...words].filter((word) => tokens.has(word));
        return { point, hits, source: project.name.split(":")[0] };
      }),
    )
    .filter((entry) => entry.hits.length)
    .sort((a, b) => b.hits.length - a.hits.length)
    .slice(0, 2);
  return (
    <>
      <div>
        <h3>What earns a line?</h3>
        <p>
          Change the job keywords. This small local matcher ranks real YARBA bullets by distinct
          matching words and keeps the wording intact.
        </p>
        <input
          type="text"
          aria-label="Job keywords"
          maxLength={180}
          value={job}
          onChange={(e) => setJob(e.target.value)}
        />
        <div className="lab-choices">
          {["Open3D RANSAC", "Python FastAPI", "Stockfish chess"].map((preset) => (
            <button key={preset} type="button" onClick={() => setJob(preset)}>
              {preset}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite">
        {ranked.length ? (
          ranked.map((entry) => (
            <article key={entry.point}>
              <small>
                {entry.source} · {entry.hits.length} matched
              </small>
              <p>{entry.point}</p>
            </article>
          ))
        ) : (
          <p>No matches. Try a technology from a project.</p>
        )}
      </div>
    </>
  );
}

const squares = Array.from({ length: 64 }, (_, i) => "abcdefgh"[i % 8] + (8 - Math.floor(i / 8)));
function Chess() {
  const [attempts, setAttempts] = useState(0);
  const [move, setMove] = useState("");
  const won = move === "e8",
    ended = won || attempts >= 3;
  function play(square: string) {
    setMove(square);
    if (!/^e[3-8]$/.test(square)) setAttempts((n) => n + 1);
  }
  const explanation = won
    ? "Rxe8+ · You captured the attacker and gave check."
    : ended
      ? "Forfeit. The rook is pinned. Capture on e8 to give check."
      : !move
        ? "White to move. Choose a destination for the rook on e2."
        : /^e[3-7]$/.test(move)
          ? "Legal block. Try again from e2 to give check."
          : move.endsWith("2") && move !== "e2"
            ? "Illegal. Moving sideways exposes the king on e1."
            : "Illegal rook move. Move along a rank or file.";
  return (
    <>
      <div>
        <h3>Beat the benchmark</h3>
        <p>
          Can you give check in one move with the white rook? This puzzle uses the benchmark’s
          three-strike rule. Every try starts from the same position.
        </p>
        <output aria-live="polite">{explanation}</output>
        <p>Illegal moves · {attempts} / 3</p>
        <button
          type="button"
          onClick={() => {
            setMove("");
            setAttempts(0);
          }}
        >
          Reset board
        </button>
      </div>
      <div className="demo-board">
        {squares.map((square, i) => {
          const piece =
            square === "a8"
              ? "♚"
              : square === "e8"
                ? won
                  ? "♖"
                  : "♜"
                : square === "e1"
                  ? "♔"
                  : square === "e2" && !won
                    ? "♖"
                    : "";
          return (
            <button
              key={square}
              type="button"
              aria-label={square + (piece ? ` ${piece}` : "")}
              className={(i + Math.floor(i / 8)) % 2 ? "dark-square" : ""}
              data-selected={square === move || (!move && square === "e2")}
              disabled={ended}
              onClick={() => play(square)}
            >
              {piece}
              <small>{square}</small>
            </button>
          );
        })}
      </div>
    </>
  );
}

export function ProjectLab({
  topic,
  projects,
  close,
}: {
  topic: Tour;
  projects: YarbaProject[];
  close: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView?.({ block: "nearest" });
  }, []);
  return (
    <section className="project-lab" ref={ref} tabIndex={-1} aria-label={`${tours[topic]} demo`}>
      <div className="lab-head">
        <small>{tours[topic]} / Interactive demo</small>
        <button
          type="button"
          onClick={() =>
            window.dispatchEvent(new CustomEvent(CALL_EVENT_NAME, { detail: { topic } }))
          }
        >
          ▷ Hear Muja’s AI explain
        </button>
        <button type="button" onClick={close} aria-label="Close demo">
          ×
        </button>
      </div>
      <div className="lab-body">
        {topic === "scan" ? (
          <Scan />
        ) : topic === "career" ? (
          <Career projects={projects} />
        ) : (
          <Chess />
        )}
      </div>
    </section>
  );
}
