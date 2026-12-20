import { useRef, useState } from "react";
import type { YarbaEducation } from "../../types/yarba";
import { useIsActiveViewport, usePrefersReducedMotion } from "./motion";

interface EducationSectionProps {
  education: YarbaEducation[];
}

function buildLossCurvePoints(count: number): { x: number; y: number; loss: number }[] {
  const width = 560;
  const height = 160;
  const padX = 48;
  const padTop = 24;
  const padBottom = 32;
  const usableW = width - padX * 2;
  const usableH = height - padTop - padBottom;

  return Array.from({ length: count }, (_, idx) => {
    const t = count === 1 ? 0.5 : idx / (count - 1);
    const loss = Number((0.92 * Math.exp(-2.15 * t) + 0.08).toFixed(2));
    return {
      x: padX + t * usableW,
      y: padTop + (1 - loss) * usableH,
      loss,
    };
  });
}

function buildSmoothCurvePath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    const p = points[0];
    return `M 48 ${p.y} L 512 ${p.y}`;
  }
  const first = points[0];
  let d = `M ${first.x} ${first.y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const midX = (prev.x + curr.x) / 2;
    d += ` C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`;
  }
  return d;
}

export const EducationSection = ({ education }: EducationSectionProps) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const isActive = useIsActiveViewport(sectionRef);
  const [activeIndex, setActiveIndex] = useState(0);

  if (education.length === 0) return null;

  const points = buildLossCurvePoints(education.length);
  const curvePath = buildSmoothCurvePath(points);
  const safeIndex = Math.min(activeIndex, education.length - 1);

  return (
    <div ref={sectionRef} className="space-y-5">
      <div className="border-b border-slate-800/80 pb-4">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#10B981]">
          {"training.epochs // loss curve"}
        </p>
        <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-50 mt-1.5">
          Education
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Academic checkpoints plotted along a converging validation loss curve.
        </p>
      </div>

      {/* Descending Loss Curve SVG */}
      <div className="scifi-panel rounded-xl p-4 sm:p-5 overflow-hidden">
        <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-slate-400 mb-2">
          <span>val_loss</span>
          <span className="text-[#10B981]">
            epoch {safeIndex + 1}/{education.length} · converged
          </span>
        </div>
        <svg
          viewBox="0 0 560 160"
          className="w-full h-36 sm:h-40"
          role="img"
          aria-label="Training epochs loss curve plotting academic degrees"
        >
          <defs>
            <linearGradient id="epoch-loss-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="55%" stopColor="#00E5FF" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
            <linearGradient id="epoch-area-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
            </linearGradient>
          </defs>

          {[32, 64, 96, 128].map((y) => (
            <line
              key={y}
              x1="40"
              y1={y}
              x2="524"
              y2={y}
              stroke="rgba(148,163,184,0.12)"
              strokeDasharray="3 5"
            />
          ))}

          <line x1="40" y1="128" x2="524" y2="128" stroke="rgba(148,163,184,0.3)" />
          <line x1="40" y1="20" x2="40" y2="128" stroke="rgba(148,163,184,0.3)" />

          {points.length > 1 && (
            <path
              d={`${curvePath} L ${points[points.length - 1].x} 128 L ${points[0].x} 128 Z`}
              fill="url(#epoch-area-grad)"
            />
          )}

          <path
            d={curvePath}
            fill="none"
            stroke="url(#epoch-loss-grad)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {points.map((pt, idx) => {
            const edu = education[idx];
            const isSelected = idx === safeIndex;
            return (
              <g key={`${edu.university_name}-${edu.degree}-${edu.time}`}>
                {isSelected && !reducedMotion && isActive && (
                  <circle cx={pt.x} cy={pt.y} r="13" fill="rgba(16,185,129,0.2)">
                    <animate
                      attributeName="r"
                      values="9;16;9"
                      dur="2.2s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      values="0.5;0.1;0.5"
                      dur="2.2s"
                      repeatCount="indefinite"
                    />
                  </circle>
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 6.5 : 5}
                  fill={isSelected ? "#10B981" : "#0B1120"}
                  stroke={isSelected ? "#E2E8F0" : "#00E5FF"}
                  strokeWidth="2"
                />
                <text
                  x={pt.x}
                  y="148"
                  textAnchor="middle"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  ep.{idx + 1}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="mt-2 flex flex-wrap gap-2">
          {education.map((edu, idx) => {
            const isSelected = idx === safeIndex;
            return (
              <button
                key={`btn-${edu.university_name}-${edu.degree}-${edu.time}`}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setActiveIndex(idx)}
                className={`font-mono text-[10px] px-2.5 py-1 rounded border transition-colors cursor-pointer ${
                  isSelected
                    ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981]"
                    : "border-slate-800 bg-[#070B14] text-slate-400 hover:border-slate-600"
                }`}
              >
                ep.{idx + 1} · {edu.time}
              </button>
            );
          })}
        </div>
      </div>

      {/* Degree Checkpoint Cards */}
      <div className="space-y-4">
        {education.map((edu, idx) => {
          const isSelected = idx === safeIndex;
          return (
            <button
              key={`${edu.university_name}-${edu.degree}-${edu.time}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-pressed={isSelected}
              className={`w-full text-left scifi-panel rounded-xl p-5 cursor-pointer transition-all ${
                isSelected ? "border-[#10B981]/50 shadow-[0_0_24px_rgba(16,185,129,0.08)]" : ""
              }`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#10B981]/10 border border-[#10B981]/35 text-[#10B981]">
                    EP.{idx + 1}
                  </span>
                  <h3 className="font-serif text-lg font-semibold text-slate-50">
                    {[edu.degree_type, edu.degree].filter(Boolean).join(" ")}
                  </h3>
                </div>
                <span className="font-mono text-xs text-[#10B981]">{edu.time}</span>
              </div>
              <p className="text-sm text-slate-300 mt-1.5">
                {edu.university_name}
                {edu.location ? ` · ${edu.location}` : ""}
                {edu.gpa ? ` · GPA ${edu.gpa}` : ""}
              </p>
              {edu.transcript.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {edu.transcript.map((course) => (
                    <span
                      key={course}
                      className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#070B14] border border-slate-800 text-slate-400"
                    >
                      {course}
                    </span>
                  ))}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
