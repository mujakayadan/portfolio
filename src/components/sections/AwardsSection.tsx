import type { YarbaAward } from "../../types/yarba";

interface AwardsSectionProps {
  awards: YarbaAward[];
}

export const AwardsSection = ({ awards }: AwardsSectionProps) => {
  if (awards.length === 0) return null;

  return (
    <div className="space-y-5">
      <div className="border-b border-slate-800/80 pb-4">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-amber-400">
          {"achievements // unlocked"}
        </p>
        <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-50 mt-1.5">
          Awards
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Verified research honors and competition distinctions.
        </p>
      </div>

      <div className="space-y-4">
        {awards.map((award) => (
          <article
            key={award.name}
            className="scifi-panel rounded-xl p-5 border-amber-400/20 hover:border-amber-400/45 transition-colors"
          >
            <div className="flex items-start gap-4">
              <div
                aria-hidden="true"
                className="shrink-0 w-10 h-10 rounded-lg border border-amber-400/40 bg-amber-400/10 flex items-center justify-center shadow-[0_0_16px_rgba(245,158,11,0.16)]"
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="w-5 h-5 text-amber-300"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M8 21h8" />
                  <path d="M12 17v4" />
                  <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
                  <path d="M7 6H4v2a3 3 0 0 0 3 3" />
                  <path d="M17 6h3v2a3 3 0 0 1-3 3" />
                </svg>
              </div>

              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-amber-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  Achievement Unlocked
                </span>
                <h3 className="font-serif text-lg font-semibold text-slate-50 mt-1">
                  {award.name}
                </h3>
                <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">{award.explanation}</p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
