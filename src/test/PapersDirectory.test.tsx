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
  expect(
    screen
      .getByRole("navigation", { name: "Publications" })
      .querySelector('[aria-current="location"]'),
  ).toHaveAttribute("title", expected[0]);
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

it("tracks the reading position in either direction and reaches the final short paper", async () => {
  vi.mocked(fetchPopularArticles).mockReturnValueOnce(new Promise(() => {}));
  render(<PapersDirectory publications={publications} />);
  const nav = screen.getByRole("navigation");
  Object.defineProperty(nav, "offsetWidth", { value: 240 });
  const cards = screen.getAllByRole("article");
  const height = window.innerHeight;
  let offset = 0;
  cards.forEach((card, i) => {
    vi.spyOn(card, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(0, height * (i * 0.5 - offset), 800, height * 0.45),
    );
  });
  const check = async (position: number, title: string) => {
    offset = position;
    fireEvent.scroll(window);
    await waitFor(() => {
      const links = nav.querySelectorAll('[aria-current="location"]');
      expect(links).toHaveLength(1);
      expect(links[0]).toHaveAttribute("title", title);
    });
  };
  try {
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(4 * height);
    await check(0.25, "newest");
    await check(0, "older");
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(height);
    await check(0.5, "notes");
  } finally {
    vi.restoreAllMocks();
  }
});
it("updates the index as soon as live engagement replaces the initial ranking", async () => {
  vi.mocked(fetchPopularArticles).mockResolvedValueOnce([stats("newest", 19, 2)]);
  render(<PapersDirectory publications={publications} initialPopular={[stats("notes", 3, 2)]} />);
  checkOrder(["notes", "older", "newest"]);
  await waitFor(() => checkOrder(["newest", "older", "notes"]));
});

it("sorts Latest by full YYYY-MM-DD under the hood while displaying YYYY-MM without the day", () => {
  vi.mocked(fetchPopularArticles).mockReturnValueOnce(new Promise(() => {}));
  render(
    <PapersDirectory
      publications={[
        entry("earlier-dec", "paper", "2026-12-20"),
        entry("later-dec", "paper", "2026-12-22"),
      ]}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Latest" }));
  checkOrder(["later-dec", "earlier-dec"]);
  expect(screen.queryByText(/2026-12-2[02]/)).toBeNull();
  expect(screen.getAllByText("2026-12").length).toBeGreaterThanOrEqual(2);
});
