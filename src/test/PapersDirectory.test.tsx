import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { PapersDirectory } from "../components/PapersDirectory";
import { fetchPopularArticles } from "../services/yarbaApi";
import type { PublicationEntry } from "../types/content";

vi.mock("../services/yarbaApi", () => ({ fetchPopularArticles: vi.fn() }));

function entry(slug: string, kind: PublicationEntry["kind"], date: string): PublicationEntry {
  return {
    slug,
    kind,
    date,
    tags: [],
    authors: [],
    citations: [],
    defaultLang: "en",
    variants: {
      en: {
        lang: "en",
        label: "English",
        title: slug,
        abstract: "",
        markdown: "",
        headings: [],
        readingTimeMinutes: 3,
      },
    },
  };
}
const publications = [
  entry("older", "paper", "2024"),
  entry("newest", "paper", "2026-12-20"),
  entry("notes", "engineering", "2025-01"),
];
const stats = (slug: string, score: number, views: number) => ({
  slug,
  score,
  views,
  pdfDownloads: 0,
  doiClicks: 0,
  repoClicks: 0,
});
function checkOrder(expected: string[]) {
  const articles = screen.getAllByRole("article");
  expect(articles.map((article) => within(article).getByRole("heading").textContent)).toEqual(
    expected,
  );
  for (const nav of screen.getAllByRole("navigation")) {
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.title)).toEqual(expected);
    links.forEach((link, i) => {
      expect(link).toHaveAttribute(
        "href",
        within(articles[i]).getByRole("heading").querySelector("a")?.getAttribute("href"),
      );
      expect(link.firstElementChild?.textContent).toBe(articles[i].dataset.folio);
    });
  }
}
it("keeps both indexes in the same mixed order through engagement, date and category changes", () => {
  vi.mocked(fetchPopularArticles).mockReturnValueOnce(new Promise(() => {}));
  render(
    <PapersDirectory
      publications={publications}
      initialPopular={[stats("older", 5, 3), stats("notes", 8, 1), stats("newest", 5, 4)]}
    />,
  );
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  click("Index");
  expect(screen.getAllByRole("navigation")).toHaveLength(2);
  checkOrder(["notes", "newest", "older"]);
  click("Latest");
  checkOrder(["newest", "notes", "older"]);
  click("Papers");
  checkOrder(["newest", "older"]);
  click("Engineering");
  checkOrder(["notes"]);
  click("All");
  click("Most Engaged");
  checkOrder(["notes", "newest", "older"]);
});
it("updates the index as soon as live engagement replaces the initial ranking", async () => {
  vi.mocked(fetchPopularArticles).mockResolvedValueOnce([stats("newest", 19, 2)]);
  render(<PapersDirectory publications={publications} initialPopular={[stats("notes", 3, 2)]} />);
  checkOrder(["notes", "older", "newest"]);
  await waitFor(() => checkOrder(["newest", "older", "notes"]));
});
