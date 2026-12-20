import { useEffect, useRef, useState } from "react";
import { useDocumentVisible, useReducedMotion } from "./useReducedMotion";

export interface TraceRailSection {
  id: string;
  label: string;
}

export interface TraceRailProps {
  sections: TraceRailSection[];
}

// PortfolioView uses max-w-6xl (1152px):
// - < 1280px: outer gutter < 64px -> hide side rail (zero overlap)
// - 1280px..1535px: outer gutter 64px..191px -> compact dot rail (~32px wide at left-2.5 = 42px)
// - >= 1536px (2xl): outer gutter >= 192px -> full labeled rail (~156px wide at left-3 = 168px)
type RailLayoutMode = "hidden" | "compact" | "labeled";

const COMPACT_QUERY = "(min-width: 1280px)";
const LABELED_QUERY = "(min-width: 1536px)";

export const TraceRail = ({ sections }: TraceRailProps) => {
  const reducedMotion = useReducedMotion();
  const docVisible = useDocumentVisible();
  const spineRef = useRef<HTMLDivElement | null>(null);
  const [layoutMode, setLayoutMode] = useState<RailLayoutMode>("hidden");
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [trackHeight, setTrackHeight] = useState<number>(0);
  const [dwellMs, setDwellMs] = useState<number>(0);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const compactMq = window.matchMedia(COMPACT_QUERY);
    const labeledMq = window.matchMedia(LABELED_QUERY);

    const syncMode = () => {
      if (labeledMq.matches) {
        setLayoutMode("labeled");
      } else if (compactMq.matches) {
        setLayoutMode("compact");
      } else {
        setLayoutMode("hidden");
      }
    };

    syncMode();
    if (typeof compactMq.addEventListener === "function") {
      compactMq.addEventListener("change", syncMode);
      labeledMq.addEventListener("change", syncMode);
      return () => {
        compactMq.removeEventListener("change", syncMode);
        labeledMq.removeEventListener("change", syncMode);
      };
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (layoutMode === "hidden" || sections.length === 0 || typeof window === "undefined") {
      return;
    }

    const updateProgress = () => {
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / scrollable));
      setScrollProgress(ratio);

      const probeY = window.innerHeight * 0.34;
      let bestIdx = 0;
      let bestDistance = Number.POSITIVE_INFINITY;

      for (let i = 0; i < sections.length; i++) {
        const sec = sections[i];
        if (!sec) continue;
        const el = document.getElementById(sec.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom >= probeY) {
          bestIdx = i;
          bestDistance = 0;
          break;
        }
        const dist = Math.abs(rect.top - probeY);
        if (dist < bestDistance) {
          bestDistance = dist;
          bestIdx = i;
        }
      }

      setActiveIndex(bestIdx);
    };

    let rafPending = false;
    const onScroll = () => {
      if (rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(() => {
        rafPending = false;
        updateProgress();
      });
    };

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [layoutMode, sections]);

  useEffect(() => {
    if (layoutMode === "hidden") return;
    const spine = spineRef.current;
    if (!spine) return;

    const measure = () => {
      setTrackHeight(Math.max(0, spine.clientHeight - 7));
    };
    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(spine);
    return () => observer.disconnect();
  }, [layoutMode]);

  useEffect(() => {
    setDwellMs(0);
    if (layoutMode !== "labeled" || reducedMotion || !docVisible || typeof window === "undefined") {
      return;
    }
    const timer = window.setInterval(() => {
      setDwellMs((prev) => prev + 100);
    }, 100);
    return () => window.clearInterval(timer);
  }, [docVisible, layoutMode, reducedMotion]);

  if (sections.length === 0 || layoutMode === "hidden") {
    return null;
  }

  const isLabeled = layoutMode === "labeled";

  const handleJump = (id: string) => {
    if (typeof document === "undefined") return;
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
  };

  const count = sections.length;
  const dotTranslateY = Math.round(scrollProgress * trackHeight);

  return (
    <aside
      aria-label="Request trace navigation"
      data-reduced-motion={reducedMotion ? "true" : "false"}
      data-rail-mode={layoutMode}
      data-active-section={sections[activeIndex]?.id ?? ""}
      className={`fixed top-1/2 z-30 flex -translate-y-1/2 flex-col select-none ${
        isLabeled ? "left-3" : "left-2.5"
      }`}
    >
      <div className="rounded-lg border border-slate-800/80 bg-[#070B14]/82 px-2 py-2.5 backdrop-blur-md">
        {isLabeled && (
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-800/80 pb-1.5 font-mono text-[9px] uppercase tracking-widest text-slate-500">
            <span className="inline-flex items-center gap-1 text-[#00E5FF]">
              <span
                className={`h-1.5 w-1.5 rounded-full bg-[#00E5FF] ${
                  reducedMotion || !docVisible ? "" : "fx-pulse-dot"
                }`}
              />
              trace
            </span>
            <span className="tabular-nums text-slate-400">{Math.round(scrollProgress * 100)}%</span>
          </div>
        )}

        <div className="relative flex flex-col gap-1.5">
          {/* Vertical trace spine */}
          <div
            ref={spineRef}
            className="pointer-events-none absolute bottom-2 left-[6px] top-2 w-px bg-slate-800"
          />
          {/* Active progress fill (GPU transform) */}
          <div
            className={`pointer-events-none absolute bottom-2 left-[6px] top-2 w-px origin-top bg-gradient-to-b from-[#00E5FF] to-[#8B5CF6] ${
              reducedMotion ? "" : "transition-transform duration-150"
            }`}
            style={{
              transform: `scaleY(${scrollProgress})`,
            }}
          />
          {/* Sliding trace packet (GPU transform) */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-[3px] top-2 h-[7px] w-[7px] rounded-full bg-[#00E5FF] shadow-[0_0_8px_rgba(0,229,255,0.9)] ${
              reducedMotion ? "" : "transition-transform duration-150"
            }`}
            style={{
              transform: `translateY(${dotTranslateY}px)`,
            }}
          />

          {sections.map((section, idx) => {
            const isActive = idx === activeIndex;
            const isCompleted = idx < activeIndex;
            const spanLeftPct = Math.round((idx / count) * 62);
            const spanWidthPct = Math.max(18, Math.round(100 / count + 14));
            const offsetMs = idx * 42;
            const displayMs = isActive && !reducedMotion ? offsetMs + dwellMs : offsetMs;

            return (
              <button
                key={section.id}
                type="button"
                onClick={() => handleJump(section.id)}
                aria-current={isActive ? "true" : undefined}
                aria-label={section.label}
                title={section.label}
                className="group relative flex items-center gap-2 rounded px-0.5 py-0.5 text-left transition-colors hover:bg-slate-800/50 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#00E5FF]"
              >
                <span
                  className={`relative z-10 h-2.5 w-2.5 shrink-0 rounded-full border transition-colors ${
                    isActive
                      ? "border-[#00E5FF] bg-[#00E5FF]/30"
                      : isCompleted
                        ? "border-[#10B981] bg-[#10B981]/25"
                        : "border-slate-700 bg-[#0B1120] group-hover:border-slate-500"
                  }`}
                />

                {isLabeled && (
                  <div className="flex min-w-[116px] flex-col gap-0.5">
                    <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] leading-none">
                      <span
                        className={`truncate transition-colors ${
                          isActive
                            ? "font-semibold text-[#00E5FF]"
                            : isCompleted
                              ? "text-slate-300"
                              : "text-slate-500 group-hover:text-slate-300"
                        }`}
                      >
                        {section.label}
                      </span>
                      <span className="shrink-0 tabular-nums text-[8.5px] text-slate-600">
                        +{displayMs}ms
                      </span>
                    </div>
                    <div className="relative h-1 w-full overflow-hidden rounded-full bg-slate-900">
                      <span
                        className={`absolute top-0 h-full rounded-full transition-colors ${
                          isActive
                            ? "bg-[#00E5FF]"
                            : isCompleted
                              ? "bg-[#10B981]/75"
                              : "bg-slate-700/70"
                        }`}
                        style={{
                          left: `${spanLeftPct}%`,
                          width: `${Math.min(100 - spanLeftPct, spanWidthPct)}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
