import { describe, expect, it } from "vitest";
import { chronology, interval, inYear } from "../lib/chronology";
import type { YarbaPortfolioContent } from "../types/yarba";

const now = new Date("2026-12-21T00:00:00Z");
const profile: YarbaPortfolioContent = {
  personal: {
    full_name: null,
    email: null,
    phone: null,
    linkedin: null,
    github: null,
    website: null,
    profile_picture_url: null,
  },
  life_story: null,
  work_experience: [
    "Aug 2026 - Present",
    "Aug 2025 - Aug 2026",
    "Mar 2025 - Apr 2026",
    "2020 - 2021",
  ].map((time) => ({ time, company: time, job_title: "Role", location: "", responsibilities: [] })),
  education: [],
  skills: [],
  publications: [],
  projects: [{ date: "2025", name: "App", link: null, bullet_points: [] }],
  awards: [
    { name: "Scholarship", explanation: "Grant (Sep 2021 - Sep 2023)" },
    { name: "Prize", explanation: "Competition 2242" },
  ],
};
describe("timeline", () => {
  it("preserves the precision of the public profile and publication archive", () => {
    expect(interval("Jan, 2023", now)).toEqual(interval("2023-01", now));
    expect(interval("2025", now)).toMatchObject({ annual: true, range: false });
    expect(interval("2023–2025", now)).toMatchObject({ start: 2023 * 12, end: 2026 * 12 });
    expect(interval("2024-02-29", now)?.day).toBe(29);
    expect(interval("2023-02-29", now)).toBeNull();
    expect(interval("2025 - 2019", now)).toBeNull();
  });
  it("reuses lanes only after the last shared month", () => {
    const { records, lanes } = chronology(profile, [], now);
    expect(lanes).toBe(2);
    const jobs = records.filter((r) => r.kind === "Work");
    expect(jobs[0].span?.current).toBe(true);
    expect(jobs[0].lane).not.toBe(jobs[1].lane);
    expect(jobs[0].lane).toBe(jobs[2].lane);
    expect(jobs.filter((r) => inYear(r, 2026))).toHaveLength(3);
    expect(jobs.filter((r) => inYear(r, 2025))).toHaveLength(2);
    expect(records.find((r) => r.title === "App")?.lane).toBe(-1);
  });
  it("keeps unknown dates separate and includes multi-year awards", () => {
    const { records } = chronology(
      profile,
      [{ title: "Article", href: "/posts/post", date: "2025-06-01" }],
      now,
    );
    expect(records.at(-1)).toMatchObject({ title: "Prize", span: null });
    expect(records.filter((r) => inYear(r, 2022)).map((r) => r.title)).toEqual(["Scholarship"]);
    expect(records.filter((r) => inYear(r, 2025)).map((r) => r.title)).toEqual([
      "Aug 2025 - Aug 2026",
      "Mar 2025 - Apr 2026",
      "Article",
      "App",
    ]);
  });
});
