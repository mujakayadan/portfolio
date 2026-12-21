import { useEffect, useRef, useState } from "react";
import { useIsActiveViewport, usePrefersReducedMotion } from "../../lib/motion";
import type { YarbaWorkExperience } from "../../types/yarba";

interface ExperienceSectionProps {
  experiences: YarbaWorkExperience[];
}

function roleKey(exp: YarbaWorkExperience): string {
  return `${exp.company}-${exp.job_title}-${exp.time}`;
}

export const ExperienceSection = ({ experiences }: ExperienceSectionProps) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const isActive = useIsActiveViewport(sectionRef);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => {
    const first = experiences[0];
    return first ? new Set([roleKey(first)]) : new Set();
  });

  useEffect(() => {
    const focus = () => {
      const index = experiences.findIndex((_, i) => window.location.hash === `#job-${i}`);
      if (index >= 0) setExpandedKeys(new Set([roleKey(experiences[index])]));
    };
    focus();
    window.addEventListener("hashchange", focus);
    return () => window.removeEventListener("hashchange", focus);
  }, [experiences]);
  if (experiences.length === 0) return null;

  const allExpanded = experiences.every((exp) => expandedKeys.has(roleKey(exp)));

  const toggleRole = (key: string) => {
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
      setExpandedKeys(new Set(experiences.map(roleKey)));
    }
  };

  return (
    <div ref={sectionRef} className="space-y-6">
      <div className="section-head">
        <h2>Work experience</h2>
        <button type="button" onClick={toggleAll}>
          {allExpanded ? "Collapse all" : "Expand all"}
        </button>
      </div>
      <div className="relative pl-7 sm:pl-9 space-y-4">
        <div
          aria-hidden="true"
          className="absolute left-[11px] sm:left-[15px] top-4 bottom-4 w-px bg-gradient-to-b from-[#00E5FF]/70 via-[#8B5CF6]/45 to-slate-800/40"
        />

        {experiences.map((exp, index) => {
          const key = roleKey(exp);

          const isOpen = expandedKeys.has(key);
          const isHead = index === 0;
          const panelId = `role-${index}`;

          return (
            <article id={`job-${index}`} key={key} className="relative">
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

              <div className="rounded-xl bg-white/[0.025] border border-white/10">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleRole(key)}
                  className="w-full text-left p-5 sm:p-6 flex flex-col gap-3 hover:bg-slate-900/40 transition-colors cursor-pointer"
                >
                  <span className="flex w-full flex-wrap items-center justify-between gap-3">
                    <span>
                      <strong className="block text-lg font-medium">{exp.job_title}</strong>
                      <span className="text-sm text-slate-400">
                        {exp.company}
                        {exp.location ? ` · ${exp.location}` : ""}
                      </span>
                    </span>
                    <span className="font-mono text-sm text-[#65eee1]">
                      {exp.time} <span aria-hidden="true">{isOpen ? "−" : "+"}</span>
                    </span>
                  </span>
                </button>

                {isOpen && exp.responsibilities.length > 0 && (
                  <div id={panelId} className="px-6 pb-6 text-slate-300">
                    <ul className="list-disc space-y-3 pl-4 text-sm leading-relaxed marker:text-[#65eee1]">
                      {exp.responsibilities.map((point) => (
                        <li key={point}>{point}</li>
                      ))}
                    </ul>
                    <button
                      className="ask-context"
                      type="button"
                      onClick={() =>
                        window.dispatchEvent(
                          new CustomEvent("muja:call", {
                            detail: {
                              question: `What was technically challenging about Muja’s work at ${exp.company}, and how did he measure success?`,
                            },
                          }),
                        )
                      }
                    >
                      Ask about this role ↗
                    </button>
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
