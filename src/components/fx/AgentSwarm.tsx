import { useEffect, useRef, useState } from "react";
import { useDocumentVisible, useReducedMotion } from "./useReducedMotion";

type AgentRole = "planner" | "researcher" | "critic" | "builder";

interface AgentSpec {
  role: AgentRole;
  code: string;
  accent: string;
  border: string;
  glow: string;
  messages: string[];
  baseOffsetY: number;
}

const DESKTOP_QUERY = "(min-width: 768px)";

const AGENTS: AgentSpec[] = [
  {
    role: "planner",
    code: "PLN",
    accent: "#00E5FF",
    border: "border-[#00E5FF]/40",
    glow: "shadow-[0_0_14px_rgba(0,229,255,0.22)]",
    messages: ["ctx.sync", "route.200", "plan.lock"],
    baseOffsetY: -68,
  },
  {
    role: "researcher",
    code: "RSH",
    accent: "#8B5CF6",
    border: "border-[#8B5CF6]/40",
    glow: "shadow-[0_0_14px_rgba(139,92,246,0.22)]",
    messages: ["cite.idx", "rag.hit", "mem.pin"],
    baseOffsetY: -22,
  },
  {
    role: "critic",
    code: "CRT",
    accent: "#10B981",
    border: "border-[#10B981]/40",
    glow: "shadow-[0_0_14px_rgba(16,185,129,0.22)]",
    messages: ["proof.chk", "diff.ok", "lint.pass"],
    baseOffsetY: 24,
  },
  {
    role: "builder",
    code: "BLD",
    accent: "#F59E0B",
    border: "border-[#F59E0B]/40",
    glow: "shadow-[0_0_14px_rgba(245,158,11,0.22)]",
    messages: ["span.ack", "edge.ok", "emit.pkg"],
    baseOffsetY: 70,
  },
];

function AgentGlyph({ role, color }: { role: AgentRole; color: string }) {
  return (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden="true">
      {role === "planner" && (
        <>
          <polygon
            points="10,2 17,6 17,14 10,18 3,14 3,6"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
          <circle cx="10" cy="10" r="2.2" fill={color} />
        </>
      )}
      {role === "researcher" && (
        <>
          <circle cx="9" cy="9" r="5" fill="none" stroke={color} strokeWidth="1.5" />
          <line x1="13" y1="13" x2="17.5" y2="17.5" stroke={color} strokeWidth="1.6" />
          <circle cx="9" cy="9" r="1.5" fill={color} />
        </>
      )}
      {role === "critic" && (
        <>
          <path
            d="M10 2.2 L16.5 5 V10.2 C16.5 13.9 13.6 16.6 10 18 C6.4 16.6 3.5 13.9 3.5 10.2 V5 Z"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
          <path d="M7.2 10.2 L9.2 12.2 L13 8" fill="none" stroke={color} strokeWidth="1.5" />
        </>
      )}
      {role === "builder" && (
        <>
          <rect
            x="4"
            y="4"
            width="12"
            height="12"
            rx="2"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
          <path d="M7 10 H13 M10 7 V13" stroke={color} strokeWidth="1.5" />
        </>
      )}
    </svg>
  );
}

export const AgentSwarm = () => {
  const reducedMotion = useReducedMotion();
  const docVisible = useDocumentVisible();
  const sectionsRef = useRef<HTMLElement[]>([]);
  const [isDesktop, setIsDesktop] = useState<boolean>(false);
  const [focusY, setFocusY] = useState<number>(48);
  const [activeAgentIdx, setActiveAgentIdx] = useState<number>(0);
  const [tick, setTick] = useState<number>(0);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia(DESKTOP_QUERY);
    setIsDesktop(mq.matches);

    const onChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches);
    };
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (!isDesktop || typeof window === "undefined") return;

    const refreshSections = () => {
      sectionsRef.current = Array.from(document.querySelectorAll<HTMLElement>("section[id]"));
    };

    const updateFocus = () => {
      if (sectionsRef.current.length === 0 || sectionsRef.current.some((el) => !el.isConnected)) {
        refreshSections();
      }
      const sections = sectionsRef.current;
      if (sections.length === 0) return;

      const vh = window.innerHeight || 800;
      const targetLine = vh * 0.45;
      let bestTop = vh * 0.48;
      let bestDist = Number.POSITIVE_INFINITY;

      for (const section of sections) {
        const rect = section.getBoundingClientRect();
        const center = rect.top + Math.min(rect.height, vh * 0.5) * 0.5;
        const dist = Math.abs(center - targetLine);
        if (dist < bestDist) {
          bestDist = dist;
          bestTop = center;
        }
      }

      const clampedPct = Math.min(72, Math.max(24, (bestTop / vh) * 100));
      setFocusY(clampedPct);
    };

    let rafPending = false;
    const onScroll = () => {
      if (rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(() => {
        rafPending = false;
        updateFocus();
      });
    };

    const onResize = () => {
      refreshSections();
      onScroll();
    };

    refreshSections();
    updateFocus();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [isDesktop]);

  useEffect(() => {
    if (!isDesktop || reducedMotion || !docVisible || typeof window === "undefined") {
      return;
    }

    const timer = window.setInterval(() => {
      setTick((prev) => prev + 1);
      setActiveAgentIdx((prev) => (prev + 1) % AGENTS.length);
    }, 2600);

    return () => window.clearInterval(timer);
  }, [docVisible, isDesktop, reducedMotion]);

  const activeAgent = AGENTS[activeAgentIdx] ?? AGENTS[0];
  const activeMessage = activeAgent
    ? (activeAgent.messages[tick % activeAgent.messages.length] ?? activeAgent.messages[0])
    : "";

  return (
    <div
      aria-hidden="true"
      data-component="agent-swarm"
      data-reduced-motion={reducedMotion ? "true" : "false"}
      className="pointer-events-none fixed right-3 top-0 z-20 hidden h-screen w-40 select-none md:block"
    >
      <div
        className={`relative h-full w-full ${
          reducedMotion ? "" : "transition-transform duration-700 ease-out"
        }`}
        style={{
          transform: `translate3d(0, ${focusY - 50}vh, 0)`,
        }}
      >
        {/* Subtle vertical coordination tether */}
        <svg
          viewBox="0 0 160 200"
          className="absolute right-1 top-1/2 h-[200px] w-[160px] -translate-y-1/2 overflow-visible"
          aria-hidden="true"
        >
          <line
            x1="142"
            y1="28"
            x2="142"
            y2="172"
            stroke="rgba(148, 163, 184, 0.22)"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
        </svg>

        {AGENTS.map((agent, idx) => {
          const isSpeaking = idx === activeAgentIdx;
          const driftY = reducedMotion ? 0 : Math.sin((tick + idx) * 1.15) * (isSpeaking ? -3 : 4);
          const driftX = reducedMotion ? 0 : isSpeaking ? -6 : idx % 2 === 0 ? 0 : -2;

          return (
            <div
              key={agent.role}
              data-agent-role={agent.role}
              className={`absolute right-0 top-1/2 flex items-center justify-end gap-2 ${
                reducedMotion ? "" : "transition-transform duration-700 ease-out"
              }`}
              style={{
                transform: `translate3d(${driftX}px, ${agent.baseOffsetY + driftY - 14}px, 0)`,
              }}
            >
              {isSpeaking && (
                <span
                  className={`rounded border bg-[#070B14]/90 px-1.5 py-0.5 font-mono text-[9px] tracking-wider text-slate-200 backdrop-blur-sm ${agent.border} ${
                    reducedMotion || !docVisible || !isDesktop ? "" : "fx-status-tag"
                  }`}
                >
                  {activeMessage}
                </span>
              )}

              <div
                className={`flex h-7 w-7 items-center justify-center rounded-full border bg-[#0B1120]/90 backdrop-blur-sm ${agent.border} ${
                  isSpeaking ? agent.glow : "opacity-70"
                }`}
                title={`${agent.role} (${agent.code})`}
              >
                <AgentGlyph role={agent.role} color={agent.accent} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
