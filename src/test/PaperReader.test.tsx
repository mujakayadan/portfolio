import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PaperReader } from "../components/PaperReader";
import { fetchPopularArticles } from "../services/yarbaApi";
import type { PublicationEntry } from "../types/content";

vi.mock("../services/yarbaApi", () => ({ fetchPopularArticles: vi.fn() }));
vi.mock("../services/activityLogger", () => ({ trackActivity: vi.fn() }));

function makeEntry(slug: string, kind: PublicationEntry["kind"], date: string): PublicationEntry {
  return {
    slug,
    kind,
    date,
    tags: [],
    authors: ["Author"],
    citations: [],
    defaultLang: "en",
    variants: {
      en: {
        lang: "en",
        label: "English",
        title: slug,
        abstract: "Abstract text.",
        markdown: "Body text.",
        headings: [],
        readingTimeMinutes: 3,
      },
    },
  };
}

const stats = (slug: string, score: number, views: number) => ({
  slug,
  score,
  views,
  pdfDownloads: 0,
  doiClicks: 0,
  repoClicks: 0,
});

const publications = [
  makeEntry("alpha", "paper", "2024-01-01"),
  makeEntry("beta", "paper", "2025-01-01"),
  makeEntry("gamma", "paper", "2026-01-01"),
  makeEntry("notes", "engineering", "2025-06-01"),
];

describe("PaperReader publications sidebar ordering", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
  });

  it("orders desktop and mobile sidebars and prev/next links by initialPopular engagement", () => {
    vi.mocked(fetchPopularArticles).mockReturnValueOnce(new Promise(() => {}));
    render(
      <PaperReader
        entry={publications[0]}
        publications={publications}
        initialPopular={[
          stats("gamma", 10, 8),
          stats("alpha", 5, 4),
          stats("beta", 5, 2),
          stats("notes", 12, 10),
        ]}
      />,
    );

    const desktopNav = screen.getByRole("navigation", { name: "Publications" });
    expect(
      within(desktopNav)
        .getAllByRole("link")
        .map((link) => link.title),
    ).toEqual(["gamma", "alpha", "beta", "notes"]);

    fireEvent.click(screen.getByRole("button", { name: "Index" }));
    const mobileNav = screen.getByRole("navigation", { name: "Mobile publications index" });
    expect(
      within(mobileNav)
        .getAllByRole("link")
        .map((link) => link.title),
    ).toEqual(["gamma", "alpha", "beta", "notes"]);

    const pager = screen.getByRole("navigation", { name: "Publication navigation" });
    expect(within(pager).getByText("gamma")).toBeInTheDocument();
    expect(within(pager).getByText("beta")).toBeInTheDocument();
  });

  it("re-orders the sidebar when live engagement data resolves", async () => {
    vi.mocked(fetchPopularArticles).mockResolvedValueOnce([
      stats("beta", 30, 15),
      stats("gamma", 12, 6),
      stats("alpha", 4, 2),
    ]);

    render(
      <PaperReader
        entry={publications[0]}
        publications={publications}
        initialPopular={[stats("gamma", 10, 5)]}
      />,
    );

    const desktopNav = screen.getByRole("navigation", { name: "Publications" });
    expect(
      within(desktopNav)
        .getAllByRole("link")
        .map((link) => link.title),
    ).toEqual(["gamma", "alpha", "beta", "notes"]);

    await waitFor(() => {
      expect(
        within(desktopNav)
          .getAllByRole("link")
          .map((link) => link.title),
      ).toEqual(["beta", "gamma", "alpha", "notes"]);
    });
  });
});
