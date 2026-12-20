import { useState } from "react";
import { BstVisualizerGame } from "./games/BstVisualizerGame";
import { GraphPathGame } from "./games/GraphPathGame";
import { MujaTrivia } from "./games/MujaTrivia";

export type ArcadeTabId = "dijkstra" | "bst" | "trivia";

export interface ArcadeSectionProps {
  defaultTab?: ArcadeTabId;
  embedded?: boolean;
}

interface TabDef {
  id: ArcadeTabId;
  label: string;
  code: string;
  subtitle: string;
  accent: string;
}

const TABS: TabDef[] = [
  {
    id: "dijkstra",
    label: "Beat Dijkstra",
    code: "01",
    subtitle: "Shortest-path graph routing + relaxation replay",
    accent: "border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]",
  },
  {
    id: "bst",
    label: "BST Lab",
    code: "02",
    subtitle: "Interactive tree mutator, rebalance & traversals",
    accent: "border-[#8B5CF6] bg-[#8B5CF6]/15 text-[#C4B5FD]",
  },
  {
    id: "trivia",
    label: "Benchmark Muja",
    code: "03",
    subtitle: "6-question timed technical trivia & rank eval",
    accent: "border-[#10B981] bg-[#10B981]/15 text-[#10B981]",
  },
];

export function ArcadeSection({ defaultTab = "dijkstra", embedded = false }: ArcadeSectionProps) {
  const [activeTab, setActiveTab] = useState<ArcadeTabId>(defaultTab);

  return (
    <section
      aria-label="CS Arcade and Trivia Lab"
      className={`rounded-2xl border border-slate-800/90 bg-[#070B14] text-slate-100 shadow-2xl ${
        embedded ? "p-4 sm:p-6" : "p-5 sm:p-8"
      }`}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/90 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#00E5FF]/30 bg-[#00E5FF]/10 px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#00E5FF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
            {"INTERACTIVE CS ARCADE // RUNTIME READY"}
          </div>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Algorithms &amp; Engineering Benchmark Lab
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Test your shortest-path intuition against Dijkstra, mutate and rebalance a live Binary
            Search Tree, or run the 6-question Muja engineering benchmark.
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
        aria-label="CS Arcade games"
        className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3"
      >
        {TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`arcade-tab-${tab.id}`}
              aria-selected={isSelected}
              aria-controls={`arcade-panel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`cursor-pointer rounded-xl border px-4 py-3 text-left transition ${
                isSelected
                  ? tab.accent
                  : "border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700 hover:text-white"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-bold">{tab.label}</span>
                <span className="font-mono text-[10px] opacity-70">[{tab.code}]</span>
              </div>
              <p className="mt-1 text-xs opacity-75">{tab.subtitle}</p>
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
        {activeTab === "dijkstra" && <GraphPathGame />}
        {activeTab === "bst" && <BstVisualizerGame />}
        {activeTab === "trivia" && <MujaTrivia />}
      </div>
    </section>
  );
}
