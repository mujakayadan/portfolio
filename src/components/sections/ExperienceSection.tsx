import { useRef, useState } from "react";
import type { YarbaWorkExperience } from "../../types/yarba";
import { useIsActiveViewport, usePrefersReducedMotion } from "./motion";

interface ExperienceSectionProps {
  experiences: YarbaWorkExperience[];
}

function shortCommitHash(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(7, "0").slice(0, 7);
}

function makeCommitKey(exp: YarbaWorkExperience): string {
  return `${exp.company}-${exp.job_title}-${exp.time}`;
}

export const ExperienceSection = ({ experiences }: ExperienceSectionProps) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const isActive = useIsActiveViewport(sectionRef);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => {
    const first = experiences[0];
    return first ? new Set([makeCommitKey(first)]) : new Set();
  });

  if (experiences.length === 0) return null;

  const allExpanded = experiences.every((exp) => expandedKeys.has(makeCommitKey(exp)));

  const toggleCommit = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (allExpanded) {
      setExpandedKeys(new Set());
    } else {
      setExpandedKeys(new Set(experiences.map(makeCommitKey)));
    }
  };

  return (
    <div ref={sectionRef} className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#00E5FF]">
            {"$ git log --graph --stat"}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-50 mt-1.5">
            Work Experience
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Select any commit node to inspect role responsibilities as a unified diff.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleAll}
          className="font-mono text-xs text-[#00E5FF] border border-[#00E5FF]/30 bg-[#00E5FF]/5 hover:bg-[#00E5FF]/10 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
        >
          {allExpanded ? "Collapse all diffs" : "Expand all diffs"}
        </button>
      </div>

      <div className="relative pl-7 sm:pl-9 space-y-4">
        <div
          aria-hidden="true"
          className="absolute left-[11px] sm:left-[15px] top-4 bottom-4 w-px bg-gradient-to-b from-[#00E5FF]/70 via-[#8B5CF6]/45 to-slate-800/40"
        />

        {experiences.map((exp, index) => {
          const key = makeCommitKey(exp);
          const hash = shortCommitHash(key);
          const isOpen = expandedKeys.has(key);
          const isHead = index === 0;
          const panelId = `commit-diff-${hash}`;

          return (
            <article key={key} className="relative">
              <span
                aria-hidden="true"
                className={`absolute -left-[21px] sm:-left-[25px] top-6 w-3 h-3 rounded-full ring-4 ring-[#070B14] transition-colors ${
                  isHead
                    ? "bg-[#10B981] shadow-[0_0_12px_rgba(16,185,129,0.85)]"
                    : isOpen
                      ? "bg-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.7)]"
                      : "bg-slate-600"
                } ${isHead && !reducedMotion && isActive ? "animate-pulse" : ""}`}
              />

              <div className="scifi-panel rounded-xl overflow-hidden transition-colors">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleCommit(key)}
                  className="w-full text-left p-5 sm:p-6 flex flex-col gap-3 hover:bg-slate-900/40 transition-colors cursor-pointer"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-amber-300">commit {hash}</span>
                      {isHead && (
                        <span className="px-2 py-0.5 rounded bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981]">
                          HEAD → main
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="px-2.5 py-0.5 rounded-md border border-slate-800 bg-[#070B14]/90 text-[#00E5FF]">
                        {exp.time}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        {isOpen ? "[-]" : "[+]"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-xl font-semibold text-slate-50">
                        {exp.job_title}
                      </h3>
                      <p className="text-sm font-medium text-slate-300 mt-0.5">
                        {exp.company}
                        {exp.location ? ` · ${exp.location}` : ""}
                      </p>
                    </div>
                    {exp.responsibilities.length > 0 && (
                      <span className="font-mono text-[11px] text-[#10B981]">
                        +{exp.responsibilities.length} insertion
                        {exp.responsibilities.length === 1 ? "" : "s"}
                      </span>
                    )}
                  </div>
                </button>

                {isOpen && exp.responsibilities.length > 0 && (
                  <div
                    id={panelId}
                    className="border-t border-slate-800/80 bg-[#060912]/90 px-4 sm:px-6 py-4 font-mono text-xs sm:text-[13px] overflow-x-auto"
                  >
                    <p className="text-slate-500 mb-2">
                      diff --git a/roles/{hash}.md b/roles/{hash}.md
                    </p>
                    <ul className="space-y-1.5">
                      {exp.responsibilities.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2.5 rounded px-2 py-1 bg-[#10B981]/[0.07] border-l-2 border-[#10B981]/60 text-slate-200 leading-relaxed"
                        >
                          <span aria-hidden="true" className="text-[#10B981] select-none shrink-0">
                            +
                          </span>
                          <span className="font-sans text-sm text-slate-200">{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
