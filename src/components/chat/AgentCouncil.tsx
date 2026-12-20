import { useEffect, useState } from "react";
import type { ActivitySite } from "../../services/activityLogger";
import { COUNCIL_STAGES } from "./types";

interface AgentCouncilProps {
  site: ActivitySite;
  animate: boolean;
}

export function AgentCouncil({ site, animate }: AgentCouncilProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const isBlog = site === "blog";

  useEffect(() => {
    if (!animate) return;
    const intervalId = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % COUNCIL_STAGES.length);
    }, 850);
    return () => window.clearInterval(intervalId);
  }, [animate]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Agent council processing request"
      className={`rounded-xl border px-3 py-2.5 ${
        isBlog
          ? "bg-white border-[#E5E3DC] text-[#141413]"
          : "bg-[#0B1120] border-[#00E5FF]/25 text-slate-200"
      }`}
    >
      <div className="mb-2 flex items-center justify-between">
        <span
          className={`font-mono text-[10px] font-semibold uppercase tracking-[0.12em] ${
            isBlog ? "text-[#1D4ED8]" : "text-[#00E5FF]"
          }`}
        >
          Agent Council
        </span>
        <span className={`font-mono text-[10px] ${isBlog ? "text-[#5C5C58]" : "text-slate-400"}`}>
          {COUNCIL_STAGES[activeIndex]?.label}
        </span>
      </div>

      <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
        {COUNCIL_STAGES.map((stage, idx) => {
          const isActive = idx === activeIndex;
          const isDone = idx < activeIndex;
          return (
            <div key={stage.id} className="flex shrink-0 items-center gap-1">
              <div
                className={`rounded-md border px-1.5 py-1 font-mono text-[9px] leading-none transition-colors whitespace-nowrap ${
                  isActive
                    ? isBlog
                      ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                      : "bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/70 shadow-[0_0_10px_rgba(0,229,255,0.3)]"
                    : isDone
                      ? isBlog
                        ? "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]"
                        : "bg-[#10B981]/12 text-[#10B981] border-[#10B981]/45"
                      : isBlog
                        ? "bg-[#FAF9F6] text-[#5C5C58] border-[#E5E3DC]"
                        : "bg-[#070B14] text-slate-400 border-slate-700/80"
                }`}
              >
                {stage.label}
              </div>

              {idx < COUNCIL_STAGES.length - 1 && (
                <div
                  aria-hidden="true"
                  className={`relative h-[2px] w-4 overflow-hidden rounded-full ${
                    isBlog ? "bg-[#E5E3DC]" : "bg-slate-700"
                  }`}
                >
                  <span
                    className={`absolute left-0 top-1/2 -mt-[3px] h-1.5 w-1.5 rounded-full ${
                      isBlog ? "bg-[#1D4ED8]" : "bg-[#00E5FF] shadow-[0_0_6px_#00E5FF]"
                    } ${animate ? "muja-council-dot" : ""}`}
                    style={{
                      animationDelay: animate ? `${idx * 0.25}s` : undefined,
                      opacity: animate ? undefined : idx === activeIndex ? 1 : 0.45,
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <span className="sr-only">
        Routing query through router, profile retriever, papers retriever, and composer.
      </span>
    </div>
  );
}
