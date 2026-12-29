import { isValidElement, type ReactNode, useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { getDetailPath, getEntryTitle, sortPublicationsByEngagement } from "../data/publications";
import { formatPublicationDate } from "../lib/publicationDate";
import { trackActivity } from "../services/activityLogger";
import { fetchPopularArticles } from "../services/yarbaApi";
import type { PaperLanguageVariant, PublicationEntry, TocHeading } from "../types/content";
import type { PopularArticleItem } from "../types/yarba";
import { PublicationsIndex } from "./PublicationsIndex";

interface PaperReaderProps {
  entry: PublicationEntry;
  publications?: PublicationEntry[];
  initialPopular?: PopularArticleItem[];
}

interface LightboxImage {
  src: string;
  alt: string;
}

const extractTextContent = (node: ReactNode): string => {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractTextContent).join("");
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractTextContent(node.props.children);
  }
  return "";
};

const fallbackSlug = (text: string): string =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const resolveHeadingId = (text: string, headings: TocHeading[]): string => {
  const normalized = text.trim().toLowerCase();
  const match = headings.find((h) => h.text.trim().toLowerCase() === normalized);
  return match ? match.id : fallbackSlug(text);
};

export const PaperReader = ({
  entry,
  publications = [],
  initialPopular = [],
}: PaperReaderProps) => {
  const [selectedLang, setSelectedLang] = useState<"en" | "tr">(entry.defaultLang);
  const [copiedBibtex, setCopiedBibtex] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeHeadingId, setActiveHeadingId] = useState<string>("");
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);
  const [mobileIndexOpen, setMobileIndexOpen] = useState(false);
  const [popularItems, setPopularItems] = useState<PopularArticleItem[]>(initialPopular);

  useEffect(() => {
    if (publications.length === 0) return;
    const controller = new AbortController();
    void fetchPopularArticles({ days: 30, site: "blog", signal: controller.signal }).then(
      (items) => {
        if (items.length > 0) setPopularItems(items);
      },
    );
    return () => controller.abort();
  }, [publications.length]);

  const popularMap = useMemo(
    () => new Map(popularItems.map((item) => [item.slug, item])),
    [popularItems],
  );

  const orderedPublications = useMemo(
    () => sortPublicationsByEngagement(publications, popularMap),
    [publications, popularMap],
  );

  useEffect(() => {
    setSelectedLang(entry.defaultLang);
    setCopiedBibtex(false);
    setMobileIndexOpen(false);
    window.scrollTo(0, 0);
  }, [entry.defaultLang]);

  const variant: PaperLanguageVariant | undefined =
    entry.variants[selectedLang] ??
    entry.variants[entry.defaultLang] ??
    entry.variants.en ??
    entry.variants.tr;

  const hasBothLanguages = Boolean(entry.variants.en && entry.variants.tr);

  const headings = useMemo(() => variant?.headings ?? [], [variant]);

  useEffect(() => {
    if (entry.kind === "paper" && variant) {
      trackActivity({
        site: "blog",
        event: "paper_view",
        target: entry.slug,
        metadata: { lang: selectedLang, title: variant.title },
      });
    }
  }, [entry.kind, entry.slug, selectedLang, variant]);

  useEffect(() => {
    if (headings.length > 0 && headings[0]) {
      setActiveHeadingId(headings[0].id);
    } else {
      setActiveHeadingId("");
    }
  }, [headings]);

  useEffect(() => {
    const handleScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setScrollProgress(0);
      } else {
        setScrollProgress(Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100)));
      }

      if (headings.length === 0) return;
      let currentId = headings[0]?.id ?? "";
      for (const heading of headings) {
        const element = document.getElementById(heading.id);
        if (element) {
          const rect = element.getBoundingClientRect();
          if (rect.top <= 130) {
            currentId = heading.id;
          }
        }
      }
      setActiveHeadingId(currentId);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [headings]);

  useEffect(() => {
    if (!lightboxImage) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLightboxImage(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxImage]);

  const handleCopyBibtex = async () => {
    if (!entry.bibtex) return;
    try {
      await navigator.clipboard.writeText(entry.bibtex);
      setCopiedBibtex(true);
      window.setTimeout(() => setCopiedBibtex(false), 2000);
    } catch {
      setCopiedBibtex(false);
    }
  };

  const hasPublications = orderedPublications.length > 0;

  const { prevEntry, nextEntry } = useMemo(() => {
    const idx = orderedPublications.findIndex((item) => item.slug === entry.slug);
    return {
      prevEntry: idx > 0 ? orderedPublications[idx - 1] : undefined,
      nextEntry:
        idx >= 0 && idx < orderedPublications.length - 1 ? orderedPublications[idx + 1] : undefined,
    };
  }, [orderedPublications, entry.slug]);

  if (!variant) {
    return null;
  }

  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[3px] z-40 bg-transparent pointer-events-none"
      >
        <div
          className="h-full bg-[#1D4ED8] transition-[width] duration-75"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      <div className="max-w-[1720px] mx-auto px-4 sm:px-6 xl:px-8 pt-8 pb-20">
        <div className="mb-8">
          <div className="flex items-center justify-between gap-4">
            <a
              href="/papers"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#5C5C58] hover:text-[#141413] transition-colors"
            >
              ← All Publications
            </a>

            {hasPublications && (
              <button
                type="button"
                aria-expanded={mobileIndexOpen}
                onClick={() => setMobileIndexOpen((open) => !open)}
                className="xl:hidden px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E5E3DC] bg-white text-[#141413] hover:border-[#141413] transition-colors cursor-pointer"
              >
                Index
              </button>
            )}
          </div>

          {mobileIndexOpen && hasPublications && (
            <nav
              aria-label="Mobile publications index"
              className="xl:hidden mt-4 p-4 rounded-xl border border-[#E5E3DC] bg-white"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5C5C58] mb-3">
                Publications
              </p>
              <PublicationsIndex
                publications={orderedPublications}
                activeSlug={entry.slug}
                preferredLang={selectedLang}
                onNavigate={() => setMobileIndexOpen(false)}
              />
            </nav>
          )}
        </div>

        <div
          className={
            hasPublications
              ? "lg:grid lg:grid-cols-[minmax(0,1fr)_230px] xl:grid-cols-[260px_minmax(0,1fr)_230px] lg:gap-8 items-start"
              : "lg:grid lg:grid-cols-[minmax(0,1fr)_230px] lg:gap-8 items-start"
          }
        >
          {hasPublications && (
            <aside
              aria-label="Publications index"
              className="hidden xl:block sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-3"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5C5C58] mb-3">
                Publications
              </p>
              <nav aria-label="Publications">
                <PublicationsIndex
                  publications={orderedPublications}
                  activeSlug={entry.slug}
                  preferredLang={selectedLang}
                />
              </nav>
            </aside>
          )}
          <article className="min-w-0">
            <header className="pb-8 border-b border-[#E5E3DC]">
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium uppercase tracking-wider text-[#5C5C58] mb-4">
                <span className="px-2.5 py-1 rounded-full bg-white border border-[#E5E3DC] text-[#141413]">
                  {entry.kind === "paper" ? "Research Paper" : "Engineering"}
                </span>
                {entry.revision && (
                  <span className="px-2.5 py-1 rounded-full bg-white border border-[#E5E3DC]">
                    {entry.revision}
                  </span>
                )}
                <span>{formatPublicationDate(entry.date)}</span>
                {entry.updatedAt &&
                  formatPublicationDate(entry.updatedAt) !== formatPublicationDate(entry.date) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Updated {formatPublicationDate(entry.updatedAt)}</span>
                    </>
                  )}
                <span aria-hidden="true">·</span>
                <span>{variant.readingTimeMinutes} min read</span>
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold text-[#141413] leading-[1.15] tracking-tight">
                {variant.title}
              </h1>

              {variant.subtitle && (
                <p className="mt-3 font-serif text-lg sm:text-xl text-[#5C5C58] leading-relaxed">
                  {variant.subtitle}
                </p>
              )}

              <p className="mt-4 text-sm text-[#5C5C58]">
                <span className="font-medium text-[#141413]">{entry.authors.join(", ")}</span>
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                {entry.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs font-mono px-2.5 py-1 rounded-md bg-[#F2F0E8] text-[#5C5C58]"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {hasBothLanguages && (
                  <fieldset
                    aria-label="Language switcher"
                    className="inline-flex rounded-lg border border-[#E5E3DC] bg-white p-0.5 m-0"
                  >
                    {(["en", "tr"] as const).map((lang) => {
                      const active = selectedLang === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSelectedLang(lang)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                            active
                              ? "bg-[#141413] text-[#FAF9F6]"
                              : "text-[#5C5C58] hover:text-[#141413]"
                          }`}
                        >
                          {lang.toUpperCase()}
                        </button>
                      );
                    })}
                  </fieldset>
                )}

                {entry.bibtex && (
                  <button
                    type="button"
                    onClick={() => void handleCopyBibtex()}
                    className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-[#E5E3DC] bg-white text-[#141413] hover:border-[#141413] transition-colors cursor-pointer"
                  >
                    {copiedBibtex ? "Copied BibTeX" : "Copy BibTeX"}
                  </button>
                )}

                {variant.pdfUrl && (
                  <a
                    href={variant.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackActivity({ site: "blog", event: "pdf_download", target: entry.slug })
                    }
                    className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1e40af] transition-colors"
                  >
                    Download PDF
                  </a>
                )}

                {entry.repoUrl && (
                  <a
                    href={entry.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackActivity({ site: "blog", event: "repo_click", target: entry.slug })
                    }
                    className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-[#E5E3DC] bg-white text-[#141413] hover:border-[#141413] transition-colors"
                  >
                    Source / Repo ↗
                  </a>
                )}

                {entry.doi && (
                  <a
                    href={`https://doi.org/${entry.doi}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackActivity({
                        site: "blog",
                        event: "doi_click",
                        target: entry.doi ?? entry.slug,
                      })
                    }
                    className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-[#E5E3DC] bg-white text-[#141413] hover:border-[#141413] transition-colors"
                  >
                    DOI: {entry.doi} ↗
                  </a>
                )}
              </div>
            </header>

            <section
              aria-label="Abstract"
              className="my-8 bg-white border border-[#E5E3DC] rounded-xl p-6"
            >
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5C5C58] mb-2">
                {selectedLang === "tr" ? "Özet" : "Abstract"}
              </h2>
              <div className="font-serif text-base sm:text-[1.0625rem] leading-relaxed text-[#141413] text-justify hyphens-auto [&>p]:m-0">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm, remarkMath]}
                  rehypePlugins={[rehypeKatex]}
                >
                  {variant.abstract}
                </ReactMarkdown>
              </div>
            </section>

            <div className="editorial-prose">
              <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeKatex]}
                components={{
                  h2: ({ children }) => {
                    const id = resolveHeadingId(extractTextContent(children), headings);
                    return <h2 id={id}>{children}</h2>;
                  },
                  h3: ({ children }) => {
                    const id = resolveHeadingId(extractTextContent(children), headings);
                    return <h3 id={id}>{children}</h3>;
                  },
                  table: ({ children }) => (
                    <div className="table-wrapper">
                      <table>{children}</table>
                    </div>
                  ),
                  pre: ({ children }) => {
                    const childProps =
                      children &&
                      typeof children === "object" &&
                      "props" in children &&
                      children.props &&
                      typeof children.props === "object"
                        ? (children.props as { className?: string; children?: ReactNode })
                        : null;
                    if (childProps?.className?.includes("language-tree")) {
                      return (
                        <figure className="my-6 bg-white border border-[#E5E3DC] rounded-xl p-6 overflow-x-auto">
                          <pre className="!bg-transparent !text-[#141413] !p-0 !m-0 !border-0 font-mono text-sm leading-relaxed">
                            {childProps.children}
                          </pre>
                        </figure>
                      );
                    }
                    return <pre>{children}</pre>;
                  },
                  img: ({ src, alt }) => (
                    <button
                      type="button"
                      onClick={() => {
                        if (src) {
                          setLightboxImage({ src, alt: alt ?? "" });
                        }
                      }}
                      className="block w-full text-left bg-transparent border-0 p-0 cursor-zoom-in"
                      aria-label={alt ? `Zoom figure: ${alt}` : "Zoom figure"}
                    >
                      <img src={src} alt={alt ?? ""} />
                    </button>
                  ),
                }}
              >
                {variant.markdown}
              </ReactMarkdown>
            </div>

            {entry.citations.length > 0 && (
              <section id="references" className="mt-14 pt-8 border-t border-[#E5E3DC]">
                <h2 className="font-serif text-2xl font-semibold text-[#141413] mb-6">
                  {selectedLang === "tr" ? "Kaynakça" : "References"}
                </h2>
                <ol className="space-y-3 pl-0 list-none text-sm text-[#5C5C58] leading-relaxed">
                  {entry.citations.map((citation) => (
                    <li
                      key={citation.key}
                      id={`ref-${citation.number}`}
                      className="flex gap-3 scroll-mt-24"
                    >
                      <span className="font-mono text-xs text-[#141413] pt-0.5 shrink-0">
                        [{citation.number}]
                      </span>
                      <div>
                        <span>{citation.authors}. </span>
                        <span className="text-[#141413] font-medium">{citation.title}. </span>
                        {citation.venue && <span>{citation.venue}, </span>}
                        <span>{citation.year}.</span>
                        {citation.url && (
                          <>
                            {" "}
                            <a
                              href={citation.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#1D4ED8] hover:underline break-all"
                            >
                              {citation.url}
                            </a>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {(prevEntry || nextEntry) && (
              <nav
                aria-label="Publication navigation"
                className="border-t border-[#E5E3DC] pt-6 mt-12 grid sm:grid-cols-2 gap-4"
              >
                {prevEntry ? (
                  <a
                    href={getDetailPath(prevEntry)}
                    className="group block rounded-xl border border-[#E5E3DC] bg-white p-4 hover:border-[#141413]/40 transition-colors"
                  >
                    <span className="block text-xs font-medium uppercase tracking-wider text-[#5C5C58]">
                      ← Previous
                    </span>
                    <span className="mt-1 block font-serif text-base font-semibold text-[#141413] group-hover:text-[#1D4ED8] transition-colors line-clamp-2">
                      {getEntryTitle(prevEntry, selectedLang)}
                    </span>
                  </a>
                ) : (
                  <div className="hidden sm:block" />
                )}

                {nextEntry && (
                  <a
                    href={getDetailPath(nextEntry)}
                    className="group block rounded-xl border border-[#E5E3DC] bg-white p-4 sm:text-right hover:border-[#141413]/40 transition-colors"
                  >
                    <span className="block text-xs font-medium uppercase tracking-wider text-[#5C5C58]">
                      Next →
                    </span>
                    <span className="mt-1 block font-serif text-base font-semibold text-[#141413] group-hover:text-[#1D4ED8] transition-colors line-clamp-2">
                      {getEntryTitle(nextEntry, selectedLang)}
                    </span>
                  </a>
                )}
              </nav>
            )}
          </article>

          {headings.length > 0 && (
            <aside className="hidden lg:block sticky top-24 self-start pl-4 border-l border-[#E5E3DC]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5C5C58] mb-3">
                {selectedLang === "tr" ? "İçindekiler" : "Contents"}
              </p>
              <nav aria-label="Table of contents">
                <ul className="space-y-2 list-none pl-0 m-0">
                  {headings.map((heading) => {
                    const isActive = activeHeadingId === heading.id;
                    return (
                      <li key={heading.id} className={heading.level === 3 ? "pl-3" : ""}>
                        <a
                          href={`#${heading.id}`}
                          className={`block text-[13px] leading-snug transition-colors ${
                            isActive
                              ? "text-[#1D4ED8] font-semibold"
                              : "text-[#5C5C58] hover:text-[#141413]"
                          }`}
                        >
                          <ReactMarkdown
                            remarkPlugins={[remarkMath]}
                            rehypePlugins={[rehypeKatex]}
                            components={{ p: ({ children }) => <span>{children}</span> }}
                          >
                            {heading.text}
                          </ReactMarkdown>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </aside>
          )}
        </div>
      </div>

      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.alt || "Figure preview"}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8"
        >
          <button
            type="button"
            aria-label="Close figure preview"
            onClick={() => setLightboxImage(null)}
            className="fixed inset-0 bg-[#141413]/80 backdrop-blur-xs border-0 p-0 cursor-default"
          />
          <div className="relative z-10 max-w-5xl max-h-[90vh] bg-white rounded-xl p-3 sm:p-4 shadow-2xl">
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Close figure preview"
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-[#141413] text-white flex items-center justify-center text-sm font-bold shadow-md cursor-pointer"
            >
              ×
            </button>
            <img
              src={lightboxImage.src}
              alt={lightboxImage.alt}
              className="max-h-[80vh] w-auto object-contain rounded-lg"
            />
            {lightboxImage.alt && (
              <p className="mt-2 text-xs text-[#5C5C58] text-center">{lightboxImage.alt}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
