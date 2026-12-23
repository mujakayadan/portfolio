import { useMemo } from "react";
import { getDetailPath, getEntryTitle } from "../data/publications";
import { formatPublicationDate } from "../lib/publicationDate";
import type { PublicationEntry } from "../types/content";

interface PublicationsIndexProps {
  publications: PublicationEntry[];
  ranked?: boolean;
  activeSlug?: string;
  preferredLang?: "en" | "tr";
  onNavigate?: () => void;
}

function followCurrentLink(link: HTMLAnchorElement | null) {
  const panel = link?.closest("aside");
  if (!link || !panel) return;

  // Scroll only the index. scrollIntoView would also move the reading position.
  const reveal = () => {
    if (!panel.clientHeight) return;
    const item = link.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    // Leave room above the title for context and below it for upcoming papers.
    const inset = Math.max(0, bounds.height - item.height) / 3;
    const delta = item.top - bounds.top - inset;
    const smooth =
      link.getAttribute("aria-current") === "location" &&
      Math.abs(delta) < bounds.height &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    panel.scrollTo({ top: panel.scrollTop + delta, behavior: smooth ? "smooth" : "instant" });
  };
  if (typeof ResizeObserver === "undefined") return reveal();
  const observer = new ResizeObserver(reveal);
  observer.observe(panel);
  observer.observe(link);
  return () => observer.disconnect();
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
                    ref={isActive ? followCurrentLink : undefined}
                    href={getDetailPath(item)}
                    title={itemTitle}
                    aria-current={isActive ? (ranked ? "location" : "page") : undefined}
                    onClick={onNavigate}
                    className={`flex gap-3 py-3 transition-colors ${
                      ranked
                        ? "px-2.5 text-[#203653] hover:bg-[#20365308] aria-[current=location]:bg-[#b33e2614] aria-[current=location]:shadow-[inset_3px_0_#a43521] aria-[current=location]:text-[#902e1d]"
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
                        {formatPublicationDate(item.date)}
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
