import { describe, expect, it } from "vitest";
import {
  comparePublicationDatesDesc,
  formatPublicationDate,
  publicationSortKey,
} from "../lib/publicationDate";

describe("publicationDate standard", () => {
  it("drops the day for display while preserving month, year, and custom labels", () => {
    expect(formatPublicationDate("2026-12-22")).toBe("2026-12");
    expect(formatPublicationDate("2026-12")).toBe("2026-12");
    expect(formatPublicationDate("2026")).toBe("2026");
    expect(formatPublicationDate("In press")).toBe("In press");
  });

  it("sorts newest first using full YYYY-MM-DD precision under the hood", () => {
    const entries = [
      { slug: "year-only", date: "2026" },
      { slug: "month-only", date: "2026-12" },
      { slug: "dec-20", date: "2026-12-20" },
      { slug: "dec-22", date: "2026-12-22" },
      { slug: "month-with-same-month-update", date: "2026-12", updatedAt: "2026-12-21" },
    ];
    const sorted = [...entries].sort(comparePublicationDatesDesc).map((e) => e.slug);
    expect(sorted).toEqual([
      "dec-22",
      "month-with-same-month-update",
      "dec-20",
      "month-only",
      "year-only",
    ]);
  });

  it("ignores cross-month updatedAt when building the primary publication sort key", () => {
    expect(publicationSortKey({ date: "2025-01", updatedAt: "2026-12-22" })).toBe("2025-01-00");
  });
});
