import { useEffect, useRef, useState } from "react";
import { useDocumentVisible, useReducedMotion } from "./useReducedMotion";

export interface PacketDividerProps {
  from: string;
  to: string;
}

export const PacketDivider = ({ from, to }: PacketDividerProps) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();
  const docVisible = useDocumentVisible();
  const [inView, setInView] = useState<boolean>(true);

  useEffect(() => {
    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      return;
    }
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInView(entry.isIntersecting);
        }
      },
      { threshold: 0.01 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [reducedMotion]);

  const animating = !reducedMotion && docVisible && inView;

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-from={from}
      data-to={to}
      data-animating={animating ? "true" : "false"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      className="my-8 flex w-full select-none items-center gap-2.5 sm:my-12 sm:gap-3 font-mono text-[10px] tracking-wider"
    >
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded border border-[#00E5FF]/20 bg-[#0B1120]/80 px-2 py-0.5 text-slate-400">
        <span className="h-1.5 w-1.5 rounded-full bg-[#00E5FF]" />
        <span>{from}</span>
      </span>

      <div className="relative h-4 flex-1 overflow-hidden">
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-[#00E5FF]/35 via-slate-700/70 to-[#10B981]/35" />

        {reducedMotion ? (
          <div className="absolute left-1/2 top-1/2 h-1.5 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-r from-[#00E5FF]/40 via-[#00E5FF] to-[#10B981]/50" />
        ) : (
          <>
            <span
              className={`fx-packet-runner ${animating ? "" : "fx-paused"}`}
              style={{ animationDelay: "0s" }}
            />
            <span
              className={`fx-packet-runner fx-packet-runner--violet ${animating ? "" : "fx-paused"}`}
              style={{ animationDelay: "1.3s" }}
            />
          </>
        )}
      </div>

      <span className="inline-flex shrink-0 items-center gap-1.5 rounded border border-[#10B981]/25 bg-[#0B1120]/80 px-2 py-0.5 text-slate-400">
        <span>{to}</span>
        <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
      </span>
    </div>
  );
};
