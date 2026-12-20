import { useState } from "react";
import type { YarbaSkillCategory } from "../../types/yarba";

interface SkillsSectionProps {
  skills: YarbaSkillCategory[];
}

function formatCategoryLabel(raw: string): string {
  return raw.replace(/[_-]+/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export const SkillsSection = ({ skills }: SkillsSectionProps) => {
  const [openCategories, setOpenCategories] = useState<Set<string>>(
    () => new Set(skills.map((group) => group.category)),
  );

  if (skills.length === 0) return null;

  const totalPackages = skills.reduce((sum, group) => sum + group.skills.length, 0);
  const allOpen = skills.every((group) => openCategories.has(group.category));

  const toggleCategory = (category: string) => {
    setOpenCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (allOpen) {
      setOpenCategories(new Set());
    } else {
      setOpenCategories(new Set(skills.map((group) => group.category)));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#00E5FF]">
            {"$ pnpm ls --depth=1"}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-50 mt-1.5">
            Technical Skills
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Collapsible dependency tree across {skills.length} domains ({totalPackages} packages).
          </p>
        </div>
        <button
          type="button"
          onClick={toggleAll}
          className="font-mono text-xs text-[#00E5FF] border border-[#00E5FF]/30 bg-[#00E5FF]/5 hover:bg-[#00E5FF]/10 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
        >
          {allOpen ? "Collapse tree" : "Expand tree"}
        </button>
      </div>

      <div className="scifi-panel rounded-xl p-5 sm:p-6 font-mono">
        <div className="flex items-center gap-2 text-xs text-slate-300 pb-3 border-b border-slate-800/70">
          <span className="text-[#00E5FF]">muja-runtime@live</span>
          <span className="text-slate-500">({totalPackages} resolved)</span>
        </div>

        <ul className="mt-3 space-y-2.5">
          {skills.map((group, idx) => {
            const isOpen = openCategories.has(group.category);
            const isLast = idx === skills.length - 1;
            const branchGlyph = isLast ? "└──" : "├──";
            const railClass = isLast ? "border-transparent" : "border-slate-700/70";
            const listId = `skills-tree-${group.category}`;

            return (
              <li key={group.category}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={listId}
                  onClick={() => toggleCategory(group.category)}
                  className="w-full text-left flex items-center justify-between gap-3 py-1.5 px-2 -mx-2 rounded-md hover:bg-slate-800/45 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-xs sm:text-sm">
                    <span aria-hidden="true" className="text-slate-500 select-none">
                      {branchGlyph}
                    </span>
                    <span className="text-[#00E5FF] font-semibold">
                      {formatCategoryLabel(group.category)}
                    </span>
                    <span className="text-slate-500 text-[11px]">({group.skills.length})</span>
                  </span>
                  <span aria-hidden="true" className="text-[11px] text-slate-400">
                    {isOpen ? "▾" : "▸"}
                  </span>
                </button>

                {isOpen && (
                  <div
                    id={listId}
                    className={`ml-3 pl-5 pt-2 pb-1 border-l ${railClass} flex flex-wrap gap-1.5`}
                  >
                    {group.skills.map((skill) => (
                      <span
                        key={skill}
                        className="text-xs px-2.5 py-1 rounded-md bg-[#070B14] border border-slate-800 text-slate-200 hover:border-[#00E5FF]/45 transition-colors"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};
