import { useMemo, useState } from "react";
import type { YarbaPortfolioContent } from "../types/yarba";
import { BstVisualizerGame } from "./games/BstVisualizerGame";
import { GraphPathGame } from "./games/GraphPathGame";
import { LossLandscapeGolf } from "./games/LossLandscapeGolf";
import { buildTriviaQuestions, MujaTrivia } from "./games/MujaTrivia";
import { PromptFirewallGame } from "./games/PromptFirewallGame";
import { Marquee } from "./Marquee";

export type ArcadeTabId = "loss-golf" | "firewall" | "dijkstra" | "bst" | "trivia";

export interface ArcadeSectionProps {
  defaultTab?: ArcadeTabId;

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
    subtitle: "Sink a gradient in the fewest shots",
    accent: "border-[#10B981] bg-[#10B981]/15 text-[#10B981]",
  },
  {
    id: "firewall",
    label: "Prompt Firewall",
    code: "02",
    subtitle: "Catch the poisoned prompts",
    accent: "border-rose-500 bg-rose-500/15 text-rose-300",
  },
  {
    id: "dijkstra",
    label: "Packet Router",
    code: "03",
    subtitle: "Race the shortest path",
    accent: "border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]",
  },
  {
    id: "bst",
    label: "Index Balancer",
    code: "04",
    subtitle: "Rotate a tree into balance",
    accent: "border-[#8B5CF6] bg-[#8B5CF6]/15 text-[#C4B5FD]",
  },
];

const TRIVIA_TAB: TabDef = {
  id: "trivia",
  label: "Dossier Quiz",
  code: "05",
  subtitle: "How well can you guess Muja?",
  accent: "border-amber-400 bg-amber-400/15 text-amber-300",
};

export function ArcadeSection({
  defaultTab = "loss-golf",

  content,
}: ArcadeSectionProps) {
  const hasTrivia = useMemo(() => buildTriviaQuestions(content).length > 0, [content]);
  const tabs = useMemo(() => (hasTrivia ? [...BASE_TABS, TRIVIA_TAB] : BASE_TABS), [hasTrivia]);

  const [selectedTab, setSelectedTab] = useState<ArcadeTabId>(defaultTab);
  const activeTab: ArcadeTabId = selectedTab === "trivia" && !hasTrivia ? "loss-golf" : selectedTab;

  return (
    <section aria-label="Arcade" className="cabinet">
      <Marquee />
      <div className="deck">
        <div className="coin">
          <span>Select game</span>
          <span>1P / Free play</span>
        </div>
        <div role="tablist" aria-label="CS Arcade modules">
          {tabs.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`arcade-tab-${tab.id}`}
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onKeyDown={(event) => {
                  const next = (
                    {
                      ArrowRight: index + 1,
                      ArrowLeft: index - 1,
                      Home: 0,
                      End: tabs.length - 1,
                    } as Record<string, number>
                  )[event.key];
                  if (next === undefined) return;
                  event.preventDefault();
                  const target = tabs[(next + tabs.length) % tabs.length].id;
                  setSelectedTab(target);
                  document.getElementById(`arcade-tab-${target}`)?.focus();
                }}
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
          key={activeTab}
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
      </div>
    </section>
  );
}
