import { useMemo } from "react";
import { getDetailPath, getEntryTitle } from "../data/publications";
import type { PublicationEntry } from "../types/content";

interface PublicationsIndexProps {
  publications: PublicationEntry[];
  ranked?: boolean;
  activeSlug?: string;
  preferredLang?: "en" | "tr";
  onNavigate?: () => void;
}

export const PublicationsIndex = ({
  publications,
  ranked = false,
  activeSlug,
  preferredLang,
  onNavigate,
}: PublicationsIndexProps) => {
  const groups = useMemo(() => {
    if (ranked) return [{ label: "", items: publications }];
    const papers = publications.filter((item) => item.kind === "paper");
    const engineering = publications.filter((item) => item.kind === "engineering");
    return [
      { label: "Papers", items: papers },
      { label: "Engineering", items: engineering },
    ].filter((group) => group.items.length > 0);
  }, [publications, ranked]);

  if (publications.length === 0) return null;

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div key={group.label}>
          {group.label && (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5C5C58] mb-2">
              {group.label}
            </p>
          )}
          <ol className="list-none pl-0 m-0 divide-y divide-[#20365340]">
            {group.items.map((item, index) => {
              const isActive = activeSlug !== undefined && item.slug === activeSlug;
              const itemTitle = getEntryTitle(item, preferredLang);
              return (
                <li key={item.slug}>
                  <a
                    href={getDetailPath(item)}
                    title={itemTitle}
                    aria-current={isActive ? "page" : undefined}
                    onClick={onNavigate}
                    className={`flex gap-3 py-3 transition-colors ${
                      ranked
                        ? "text-[#203653] hover:bg-[#20365308]"
                        : isActive
                          ? "text-[#1D4ED8] font-semibold border-l-2 border-[#1D4ED8] pl-2.5"
                          : "text-[#5C5C58] hover:text-[#141413] border-l-2 border-transparent pl-2.5"
                    }`}
                  >
                    {ranked && (
                      <span
                        aria-hidden="true"
                        className="font-serif italic text-lg leading-5 text-[#a43521]"
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block text-[13px] leading-snug [overflow-wrap:anywhere]">
                        {itemTitle}
                      </span>
                      <span className="block text-[11px] text-[#5C5C58] mt-1 font-normal">
                        {ranked && (item.kind === "paper" ? "Paper · " : "Engineering · ")}
                        {item.date}
                      </span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
};
