import { useMemo, useState } from "react";
import type { YarbaPortfolioContent } from "../types/yarba";
import { BstVisualizerGame } from "./games/BstVisualizerGame";
import { GraphPathGame } from "./games/GraphPathGame";
import { LossLandscapeGolf } from "./games/LossLandscapeGolf";
import { buildTriviaQuestions, MujaTrivia } from "./games/MujaTrivia";
import { PromptFirewallGame } from "./games/PromptFirewallGame";

export type ArcadeTabId = "loss-golf" | "firewall" | "dijkstra" | "bst" | "trivia";

export interface ArcadeSectionProps {
  defaultTab?: ArcadeTabId;
  embedded?: boolean;
  content: YarbaPortfolioContent | null;
}

interface TabDef {
  id: ArcadeTabId;
  label: string;
  code: string;
  subtitle: string;
  accent: string;
}

const BASE_TABS: TabDef[] = [
  {
    id: "loss-golf",
    label: "Loss Golf",
    code: "01",
    subtitle: "Momentum & learning-rate golf on 2D loss contours",
    accent: "border-[#10B981] bg-[#10B981]/15 text-[#10B981]",
  },
  {
    id: "firewall",
    label: "Prompt Firewall",
    code: "02",
    subtitle: "Live injection filter with Precision / Recall / F1",
    accent: "border-rose-500 bg-rose-500/15 text-rose-300",
  },
  {
    id: "dijkstra",
    label: "Packet Router",
    code: "03",
    subtitle: "Min-latency ingress/egress routing & relaxation trace",
    accent: "border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]",
  },
  {
    id: "bst",
    label: "Index Balancer",
    code: "04",
    subtitle: "Key-index mutations, rebalancing & live scans",
    accent: "border-[#8B5CF6] bg-[#8B5CF6]/15 text-[#C4B5FD]",
  },
];

const TRIVIA_TAB: TabDef = {
  id: "trivia",
  label: "Dossier Quiz",
  code: "05",
  subtitle: "Timed benchmark generated live from YARBA telemetry",
  accent: "border-amber-400 bg-amber-400/15 text-amber-300",
};

export function ArcadeSection({
  defaultTab = "loss-golf",
  embedded = false,
  content,
}: ArcadeSectionProps) {
  const hasTrivia = useMemo(() => buildTriviaQuestions(content).length > 0, [content]);
  const tabs = useMemo(() => (hasTrivia ? [...BASE_TABS, TRIVIA_TAB] : BASE_TABS), [hasTrivia]);

  const [selectedTab, setSelectedTab] = useState<ArcadeTabId>(defaultTab);
  const activeTab: ArcadeTabId = selectedTab === "trivia" && !hasTrivia ? "loss-golf" : selectedTab;

  return (
    <section
      aria-label="MUJA//OS Control-Plane Arcade"
      className={`rounded-2xl border border-slate-800/90 bg-[#070B14] text-slate-100 shadow-2xl ${
        embedded ? "p-4 sm:p-6" : "p-5 sm:p-8"
      }`}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/90 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#00E5FF]/30 bg-[#00E5FF]/10 px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#00E5FF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
            {"MUJA//OS // INTERACTIVE CONTROL-PLANE LAB"}
          </div>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Optimization, Security &amp; Systems Arcade
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Putt momentum-driven gradients through non-convex traps, defend live tool sinks from
            prompt injection, route weighted topologies, or rebalance key indexes.
          </p>
        </div>

        {embedded ? (
          <a
            href="/arcade"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2 font-mono text-xs font-semibold text-slate-200 transition hover:border-[#00E5FF]/60 hover:text-[#00E5FF]"
          >
            Open Fullscreen Arcade ↗
          </a>
        ) : (
          <a
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2 font-mono text-xs font-semibold text-slate-200 transition hover:border-[#00E5FF]/60 hover:text-[#00E5FF]"
          >
            ← Back to Portfolio
          </a>
        )}
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="CS Arcade modules"
        className={`mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 ${
          hasTrivia ? "lg:grid-cols-5" : "lg:grid-cols-4"
        }`}
      >
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`arcade-tab-${tab.id}`}
              aria-selected={isSelected}
              aria-controls={`arcade-panel-${tab.id}`}
              onClick={() => setSelectedTab(tab.id)}
              className={`cursor-pointer rounded-xl border px-3.5 py-3 text-left transition ${
                isSelected
                  ? tab.accent
                  : "border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700 hover:text-white"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold sm:text-sm">{tab.label}</span>
                <span className="font-mono text-[10px] opacity-70">[{tab.code}]</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug opacity-75">{tab.subtitle}</p>
            </button>
          );
        })}
      </div>

      {/* Active Game Panel */}
      <div
        role="tabpanel"
        id={`arcade-panel-${activeTab}`}
        aria-labelledby={`arcade-tab-${activeTab}`}
        className="mt-5"
      >
        {activeTab === "loss-golf" && <LossLandscapeGolf />}
        {activeTab === "firewall" && <PromptFirewallGame />}
        {activeTab === "dijkstra" && <GraphPathGame />}
        {activeTab === "bst" && <BstVisualizerGame />}
        {activeTab === "trivia" && hasTrivia && <MujaTrivia content={content} />}
      </div>
    </section>
  );
}
