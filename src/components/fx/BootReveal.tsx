import { type ReactNode, useEffect, useRef, useState } from "react";
import { useDocumentVisible, useReducedMotion } from "./useReducedMotion";

export interface BootRevealProps {
  id: string;
  service: string;
  children: ReactNode;
}

const SCRAMBLE_GLYPHS = "0123456789abcdef/_-";

function buildScrambled(target: string, progress: number): string {
  const revealCount = Math.floor(target.length * progress);
  let out = "";
  for (let i = 0; i < target.length; i++) {
    const ch = target[i];
    if (ch === undefined) continue;
    if (i < revealCount || ch === " " || ch === "." || ch === "-") {
      out += ch;
    } else {
      const idx = (i * 7 + Math.floor(progress * 23)) % SCRAMBLE_GLYPHS.length;
      out += SCRAMBLE_GLYPHS[idx] ?? "_";
    }
  }
  return out;
}

export const BootReveal = ({ id, service, children }: BootRevealProps) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const hasScrambledRef = useRef<boolean>(false);
  const reducedMotion = useReducedMotion();
  const docVisible = useDocumentVisible();
  const unitName = `${service}.service`;
  // Always initialize deterministically for SSR/client hydration parity (avoids React #418).
  const [booted, setBooted] = useState<boolean>(false);
  const [displayUnit, setDisplayUnit] = useState<string>(unitName);

  useEffect(() => {
    if (booted) return;

    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      setBooted(true);
      return;
    }

    const node = sectionRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setBooted(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.04, rootMargin: "0px 0px -40px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [booted, reducedMotion]);

  useEffect(() => {
    if (!booted) {
      setDisplayUnit(unitName);
      return;
    }
    if (hasScrambledRef.current) {
      setDisplayUnit(unitName);
      return;
    }
    if (reducedMotion) {
      hasScrambledRef.current = true;
      setDisplayUnit(unitName);
      return;
    }
    if (!docVisible) {
      return;
    }

    hasScrambledRef.current = true;
    const durationMs = 420;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      if (progress >= 1) {
        setDisplayUnit(unitName);
        return;
      }
      setDisplayUnit(buildScrambled(unitName, progress));
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [booted, docVisible, reducedMotion, unitName]);

  return (
    <section
      ref={sectionRef}
      id={id}
      data-service={service}
      data-boot-state={booted ? "active" : "standby"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      className={`scroll-mt-24 transition-all duration-500 ${
        booted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
      }`}
    >
      <div
        aria-hidden="true"
        className="mb-4 flex items-center justify-between gap-3 border-b border-slate-800/70 pb-2 font-mono text-[11px] tracking-wide"
      >
        <div className="flex min-w-0 items-center gap-2 text-slate-400">
          <span
            className={`shrink-0 font-semibold ${booted ? "text-[#10B981]" : "text-slate-500"}`}
          >
            {booted ? "[  OK  ]" : "[ .... ]"}
          </span>
          <span className="truncate">
            <span className="text-slate-500">{booted ? "Started " : "Starting "}</span>
            <span className="text-slate-200">{displayUnit}</span>
          </span>
        </div>
        <span
          className={`hidden shrink-0 items-center gap-1.5 text-[10px] uppercase tracking-widest sm:inline-flex ${
            booted ? "text-[#00E5FF]/80" : "text-slate-600"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              booted
                ? reducedMotion
                  ? "bg-[#10B981]"
                  : "bg-[#10B981] fx-pulse-dot"
                : "bg-slate-600"
            }`}
          />
          {booted ? "unit:active" : "unit:boot"}
        </span>
      </div>
      {children}
    </section>
  );
};
