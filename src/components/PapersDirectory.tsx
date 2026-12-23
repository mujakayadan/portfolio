import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { getDetailPath } from "../data/publications";
import { comparePublicationDatesDesc, formatPublicationDate } from "../lib/publicationDate";
import { fetchPopularArticles } from "../services/yarbaApi";
import type { PublicationEntry } from "../types/content";
import type { PopularArticleItem } from "../types/yarba";
import { PublicationsIndex } from "./PublicationsIndex";
import { Scene } from "./Scene";

type CategoryFilter = "all" | "paper" | "engineering";
type SortMode = "popular" | "latest";

interface PapersDirectoryProps {
  publications: PublicationEntry[];
  initialPopular?: PopularArticleItem[];
  authorName?: string;
}

function ReadingIndex({
  publications,
  list,
}: {
  publications: PublicationEntry[];
  list: RefObject<HTMLElement | null>;
}) {
  const nav = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const section = list.current;
    if (!section) return;
    const cards = Array.from(section.children);
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!nav.current?.offsetWidth) return;
      // Move the reading line down near the footer so even the last short card can reach it.
      const remaining = document.documentElement.scrollHeight - window.scrollY - window.innerHeight;
      const line = Math.max(window.innerHeight * 0.4, window.innerHeight - remaining);
      const next = cards.findIndex((card) => card.getBoundingClientRect().top > line);
      setCurrent(next < 0 ? publications.length - 1 : Math.max(0, next - 1));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    observer?.observe(section);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [list, publications]);

  return (
    <nav ref={nav} aria-label="Publications">
      <PublicationsIndex
        publications={publications}
        ranked
        activeSlug={publications[current]?.slug}
      />
    </nav>
  );
}

export const PapersDirectory = ({
  publications,
  initialPopular = [],
  authorName = "Muja Kayadan",
}: PapersDirectoryProps) => {
  const [phase, setPhase] = useState(0);
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [sortBy, setSortBy] = useState<SortMode>("popular");
  const [mobileIndexOpen, setMobileIndexOpen] = useState(false);
  const list = useRef<HTMLElement>(null);
  const [popularItems, setPopularItems] = useState<PopularArticleItem[]>(initialPopular);

  useEffect(() => {
    const controller = new AbortController();
    void fetchPopularArticles({ days: 30, site: "blog", signal: controller.signal }).then(
      (items) => {
        if (items.length > 0) setPopularItems(items);
      },
    );
    return () => controller.abort();
  }, []);

  const popularMap = useMemo(
    () => new Map(popularItems.map((item) => [item.slug, item])),
    [popularItems],
  );

  const filtered = useMemo(() => {
    const entries = publications.filter(
      (entry) =>
        (filter === "all" || entry.kind === filter) && (entry.variants.en || entry.variants.tr),
    );
    if (sortBy === "latest") return entries.sort(comparePublicationDatesDesc);
    return entries.sort((a, b) => {
      const aStats = popularMap.get(a.slug);
      const bStats = popularMap.get(b.slug);
      const scoreDiff = (bStats?.score ?? 0) - (aStats?.score ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      return (bStats?.views ?? 0) - (aStats?.views ?? 0);
    });
  }, [publications, popularMap, sortBy, filter]);

  return (
    <div className="journal">
      <header className="journal-title">
        <div>
          <p>Research journal &nbsp; / &nbsp; {authorName}</p>
          <h1 className="font-serif">
            Papers &amp; <em>field notes</em>
          </h1>
          <span>Experiments, benchmarks and engineering notes from my desk.</span>
        </div>
        <figure>
          <Scene world="papers" phase={phase} />
          <label>
            Phase{" "}
            <input
              type="range"
              min={-3.14}
              max={3.14}
              step={0.01}
              value={phase}
              aria-label="Wave phase"
              onChange={(e) => setPhase(e.target.valueAsNumber)}
            />{" "}
            {phase.toFixed(2)} rad
          </label>
        </figure>
      </header>
      <div className="xl:grid xl:grid-cols-[260px_minmax(0,1fr)] xl:gap-10 items-start">
        <aside
          key={`${filter}-${sortBy}`}
          aria-label="Publications index"
          className="hidden xl:block sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-3 [scrollbar-width:thin]"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-[#5C5C58] mb-3">
            Publications
          </p>
          <ReadingIndex publications={filtered} list={list} />
        </aside>

        <div className="min-w-0 max-w-5xl">
          <header className="pb-8 border-b border-[#E5E3DC]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <fieldset
                  aria-label="Filter publications"
                  className="inline-flex flex-wrap gap-2 border-0 p-0 m-0"
                >
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "paper", label: "Papers" },
                      { id: "engineering", label: "Engineering" },
                    ] as const
                  ).map((tab) => {
                    const active = filter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFilter(tab.id)}
                        className={`px-3.5 py-1.5 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#141413] text-[#FAF9F6] border-[#141413]"
                            : "bg-white text-[#5C5C58] border-[#E5E3DC] hover:text-[#141413]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </fieldset>

                <fieldset
                  aria-label="Sort publications"
                  className="inline-flex rounded-lg border border-[#E5E3DC] bg-white p-0.5 m-0"
                >
                  {(
                    [
                      { id: "popular", label: "Most Engaged" },
                      { id: "latest", label: "Latest" },
                    ] as const
                  ).map((option) => {
                    const active = sortBy === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSortBy(option.id)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          active
                            ? "bg-[#141413] text-[#FAF9F6]"
                            : "text-[#5C5C58] hover:text-[#141413]"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </fieldset>
              </div>

              <button
                type="button"
                aria-expanded={mobileIndexOpen}
                onClick={() => setMobileIndexOpen((open) => !open)}
                className="xl:hidden px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E5E3DC] bg-white text-[#141413] hover:border-[#141413] transition-colors cursor-pointer"
              >
                Index
              </button>
            </div>

            {mobileIndexOpen && (
              <nav
                aria-label="Mobile publications index"
                className="xl:hidden mt-4 p-4 rounded-xl border border-[#E5E3DC] bg-white"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5C5C58] mb-3">
                  Publications
                </p>
                <PublicationsIndex
                  publications={filtered}
                  ranked
                  onNavigate={() => setMobileIndexOpen(false)}
                />
              </nav>
            )}
          </header>

          <section ref={list} className="mt-8 space-y-6" aria-label="Publications">
            {filtered.map((entry, index) => {
              const variant =
                entry.variants[entry.defaultLang] ?? entry.variants.en ?? entry.variants.tr;
              if (!variant) return null;
              const hasBilingual = Boolean(entry.variants.en && entry.variants.tr);
              const detailPath = getDetailPath(entry);
              const stats = popularMap.get(entry.slug);

              return (
                <article
                  key={entry.slug}
                  data-folio={String(index + 1).padStart(2, "0")}
                  className="bg-white border border-[#E5E3DC] rounded-xl p-6 sm:p-8 hover:border-[#141413]/40 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5C58] mb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FAF9F6] border border-[#E5E3DC] font-medium text-[#141413]">
                        {entry.kind === "paper" ? "Paper" : "Engineering"}
                      </span>
                      {entry.revision && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-[#E5E3DC]">
                          {entry.revision}
                        </span>
                      )}
                      <span>{formatPublicationDate(entry.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{variant.readingTimeMinutes} min read</span>
                      {stats && stats.views > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{stats.views} views</span>
                        </>
                      )}
                    </div>
                    {hasBilingual && (
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#E5E3DC] text-[#141413]">
                        EN / TR
                      </span>
                    )}
                  </div>

                  <h2 className="font-serif text-2xl sm:text-[1.7rem] font-semibold text-[#141413] leading-snug">
                    <a href={detailPath} className="hover:text-[#1D4ED8] transition-colors">
                      {variant.title}
                    </a>
                  </h2>

                  <div className="mt-3 text-sm sm:text-[0.95rem] text-[#5C5C58] leading-relaxed line-clamp-3 [&>p]:m-0">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm, remarkMath]}
                      rehypePlugins={[rehypeKatex]}
                    >
                      {variant.abstract}
                    </ReactMarkdown>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      {entry.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#F2F0E8] text-[#5C5C58]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <a
                      href={detailPath}
                      className="text-sm font-medium text-[#1D4ED8] hover:underline"
                    >
                      Read {entry.kind === "paper" ? "paper" : "post"} →
                    </a>
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
};
