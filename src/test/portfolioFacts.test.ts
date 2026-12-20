import { afterEach, describe, expect, it, vi } from "vitest";
import { derivePortfolioFacts, githubLogin, safeEmail, safeHttpUrl } from "../lib/portfolioFacts";
import { fetchPublicRepos } from "../services/githubApi";
import type { GithubRepo } from "../types/github";
import type { YarbaPortfolioContent } from "../types/yarba";

function makeContent(overrides: Partial<YarbaPortfolioContent> = {}): YarbaPortfolioContent {
  return {
    personal: {
      full_name: "Ada Lovelace",
      email: "ada@example.com",
      phone: null,
      linkedin: "https://www.linkedin.com/in/ada-lovelace/",
      github: "https://github.com/adalovelace",
      website: "https://example.com",
      profile_picture_url: null,
    },
    career_summary: {
      job_titles: ["Staff ML Engineer", "Systems Architect"],
      default_job_title: "Staff ML Engineer",
      default_summary: "Building distributed inference runtimes.",
      years_of_experience: "6+",
    },
    life_story: null,
    work_experience: [
      {
        job_title: "Senior Engineer",
        company: "Acme Labs",
        location: "Remote",
        time: "2022 - 2024",
        responsibilities: ["Designed inference queue."],
      },
      {
        job_title: "Staff ML Engineer",
        company: "Analytical Engines",
        location: "London",
        time: "2024 - Present",
        responsibilities: ["Owned model serving control plane."],
      },
      {
        job_title: "ML Engineer",
        company: "acme labs",
        location: "Remote",
        time: "2020 - 2022",
        responsibilities: ["Trained tabular baselines."],
      },
    ],
    education: [],
    skills: [
      { category: "languages", skills: ["Python", "TypeScript", "python", "Rust"] },
      { category: "ml", skills: ["PyTorch", "CUDA", "Triton", "ONNX", "JAX", "Ray"] },
    ],
    projects: [],
    awards: [],
    publications: [
      {
        name: "Sparse Routing Paper",
        publisher: "NeurIPS",
        link: "https://example.com/paper",
        time: "2025",
      },
    ],
    ...overrides,
  };
}

function makeRepo(overrides: Partial<GithubRepo> = {}): GithubRepo {
  return {
    name: "control-plane",
    description: "Distributed agent router",
    html_url: "https://github.com/adalovelace/control-plane",
    language: "TypeScript",
    stargazers_count: 12,
    pushed_at: "2026-10-01T12:00:00Z",
    topics: ["agents"],
    fork: false,
    ...overrides,
  };
}

describe("githubLogin", () => {
  it("parses full GitHub URLs and bare handles", () => {
    expect(githubLogin(makeContent())).toBe("adalovelace");
    expect(
      githubLogin(
        makeContent({
          personal: {
            ...makeContent().personal,
            github: "https://www.github.com/muja-dev/?tab=repositories",
          },
        }),
      ),
    ).toBe("muja-dev");
    expect(
      githubLogin(
        makeContent({
          personal: {
            ...makeContent().personal,
            github: "github.com/muja-dev/some-repo",
          },
        }),
      ),
    ).toBe("muja-dev");
    expect(
      githubLogin(
        makeContent({
          personal: {
            ...makeContent().personal,
            github: "@muja-handle",
          },
        }),
      ),
    ).toBe("muja-handle");
    expect(
      githubLogin(
        makeContent({
          personal: {
            ...makeContent().personal,
            github: "muja-plain",
          },
        }),
      ),
    ).toBe("muja-plain");
  });

  it("returns null for null content, empty strings, non-GitHub hosts, or invalid handles", () => {
    expect(githubLogin(null)).toBeNull();
    expect(
      githubLogin(
        makeContent({
          personal: { ...makeContent().personal, github: "   " },
        }),
      ),
    ).toBeNull();
    expect(
      githubLogin(
        makeContent({
          personal: { ...makeContent().personal, github: "https://gitlab.com/adalovelace" },
        }),
      ),
    ).toBeNull();
    expect(
      githubLogin(
        makeContent({
          personal: { ...makeContent().personal, github: "https://github.com/" },
        }),
      ),
    ).toBeNull();
    expect(
      githubLogin(
        makeContent({
          personal: { ...makeContent().personal, github: "-bad-login-" },
        }),
      ),
    ).toBeNull();
    expect(
      githubLogin(
        makeContent({
          personal: { ...makeContent().personal, github: "ftp://github.com/adalovelace" },
        }),
      ),
    ).toBeNull();
    expect(
      githubLogin(
        makeContent({
          personal: { ...makeContent().personal, github: "javascript://github.com/adalovelace" },
        }),
      ),
    ).toBeNull();
  });
});

describe("safeHttpUrl", () => {
  it("accepts http and https URLs and rejects all other schemes or junk", () => {
    expect(safeHttpUrl("https://github.com/adalovelace")).toBe("https://github.com/adalovelace");
    expect(safeHttpUrl("  http://example.com/path?a=1  ")).toBe("http://example.com/path?a=1");
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(safeHttpUrl("ftp://example.com/file")).toBeNull();
    expect(safeHttpUrl("//evil.example/payload")).toBeNull();
    expect(safeHttpUrl("/relative/path")).toBeNull();
    expect(safeHttpUrl("   ")).toBeNull();
    expect(safeHttpUrl(null)).toBeNull();
    expect(safeHttpUrl(undefined)).toBeNull();
  });
});

describe("safeEmail", () => {
  it("accepts single clean email addresses and rejects whitespace or query/path chars", () => {
    expect(safeEmail("ada@example.com")).toBe("ada@example.com");
    expect(safeEmail("  ada.lovelace+dev@sub.example.org  ")).toBe(
      "ada.lovelace+dev@sub.example.org",
    );
    expect(safeEmail("ada@example.com?subject=hi")).toBeNull();
    expect(safeEmail("ada@example.com&bcc=x")).toBeNull();
    expect(safeEmail("ada@example.com#frag")).toBeNull();
    expect(safeEmail("ada@example.com/extra")).toBeNull();
    expect(safeEmail("ada lovelace@example.com")).toBeNull();
    expect(safeEmail("not-an-email")).toBeNull();
    expect(safeEmail("ada@localhost")).toBeNull();
    expect(safeEmail("   ")).toBeNull();
    expect(safeEmail(null)).toBeNull();
    expect(safeEmail(undefined)).toBeNull();
  });
});

describe("derivePortfolioFacts", () => {
  it("derives pure snake_case facts and excludes forked repos", () => {
    const repos: GithubRepo[] = [
      makeRepo({ name: "alpha", language: "Python", pushed_at: "2026-09-10T00:00:00Z" }),
      makeRepo({ name: "beta", language: "Python", pushed_at: "2026-11-20T15:30:00Z" }),
      makeRepo({ name: "gamma", language: "TypeScript", pushed_at: "2026-08-05T00:00:00Z" }),
      makeRepo({
        name: "forked-noise",
        language: "Rust",
        pushed_at: "2026-12-19T00:00:00Z",
        fork: true,
      }),
    ];

    const facts = derivePortfolioFacts(makeContent(), repos);

    expect(facts.fullName).toBe("Ada Lovelace");
    expect(facts.headlineTitle).toBe("Staff ML Engineer");
    expect(facts.yearsOfExperience).toBe("6+");
    expect(facts.roleCount).toBe(3);
    expect(facts.companyCount).toBe(2);
    expect(facts.currentRole?.company).toBe("Analytical Engines");
    expect(facts.topSkills).toEqual([
      "Python",
      "TypeScript",
      "Rust",
      "PyTorch",
      "CUDA",
      "Triton",
      "ONNX",
      "JAX",
    ]);
    expect(facts.yarbaPublicationCount).toBe(1);
    expect(facts.repoCount).toBe(3);
    expect(facts.topLanguages).toEqual([
      { language: "Python", count: 2 },
      { language: "TypeScript", count: 1 },
    ]);
    expect(facts.latestPush).toBe("2026-11-20T15:30:00Z");
  });

  it("handles missing career_summary, empty experience, and empty repos", () => {
    const content = makeContent({
      career_summary: null,
      work_experience: [],
      skills: [],
      publications: [],
    });

    const facts = derivePortfolioFacts(content, []);

    expect(facts.headlineTitle).toBeNull();
    expect(facts.yearsOfExperience).toBeNull();
    expect(facts.roleCount).toBe(0);
    expect(facts.companyCount).toBe(0);
    expect(facts.currentRole).toBeNull();
    expect(facts.topSkills).toEqual([]);
    expect(facts.yarbaPublicationCount).toBe(0);
    expect(facts.repoCount).toBe(0);
    expect(facts.topLanguages).toEqual([]);
    expect(facts.latestPush).toBeNull();
  });

  it("falls back to first work experience when no role says Present", () => {
    const content = makeContent({
      work_experience: [
        {
          job_title: "Lead Engineer",
          company: "First Co",
          location: "NYC",
          time: "2023 - 2025",
          responsibilities: ["Built pipeline."],
        },
      ],
    });
    expect(derivePortfolioFacts(content, []).currentRole?.company).toBe("First Co");
  });
});

describe("fetchPublicRepos", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns [] for empty login without calling fetch", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(fetchPublicRepos("   ")).resolves.toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("fetches unauthenticated GitHub repos and filters out forks", async () => {
    const payload: GithubRepo[] = [
      makeRepo({ name: "own-repo", fork: false }),
      makeRepo({ name: "forked-repo", fork: true }),
    ];
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(payload.map((repo) => ({ ...repo, owner: { id: 1 } }))), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await fetchPublicRepos("adalovelace");
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://api.github.com/users/adalovelace/repos?per_page=100&sort=pushed",
      expect.objectContaining({ method: "GET" }),
    );
    expect(result[0]).not.toHaveProperty("owner");
    expect(result.map((r) => r.name)).toEqual(["own-repo"]);
  });

  it("returns [] on non-ok response or network error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("rate limited", { status: 403 }),
    );
    await expect(fetchPublicRepos("adalovelace")).resolves.toEqual([]);

    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("timeout"));
    await expect(fetchPublicRepos("adalovelace")).resolves.toEqual([]);
  });
});
