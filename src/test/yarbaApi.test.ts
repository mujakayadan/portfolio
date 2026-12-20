import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPopularArticles, fetchPortfolioContent } from "../services/yarbaApi";

describe("yarbaApi", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("returns null when portfolio token or API URL is missing", async () => {
    vi.stubEnv("PUBLIC_YARBA_API_URL", "");
    vi.stubEnv("PUBLIC_YARBA_PORTFOLIO_TOKEN", "");
    await expect(fetchPortfolioContent()).resolves.toBeNull();
  });

  it("fetches snake_case portfolio content from YARBA", async () => {
    vi.stubEnv("PUBLIC_YARBA_API_URL", "https://api.yarba.app/");
    vi.stubEnv("PUBLIC_YARBA_PORTFOLIO_TOKEN", "pst_test_token");

    const payload = {
      personal: {
        full_name: "Muja Kayadan",
        email: "mujakayadan@outlook.com",
        phone: null,
        linkedin: null,
        github: null,
        website: null,
        profile_picture_url: null,
      },
      life_story: null,
      work_experience: [],
      education: [],
      skills: [],
      projects: [],
      awards: [],
      publications: [],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ ...payload, sections: [{ duplicate: true }] }),
      }),
    );

    await expect(fetchPortfolioContent()).resolves.toEqual(payload);
    expect(fetch).toHaveBeenCalledWith(
      "https://api.yarba.app/api/v1/public/portfolio/content",
      expect.objectContaining({
        headers: expect.objectContaining({
          "X-Portfolio-Site-Token": "pst_test_token",
        }),
      }),
    );
  });

  it("rejects an incomplete project list before refreshing the rendered profile", async () => {
    vi.stubEnv("PUBLIC_YARBA_API_URL", "https://example.com");
    vi.stubEnv("PUBLIC_YARBA_PORTFOLIO_TOKEN", "test");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          personal: {},
          projects: [{ name: "Incomplete" }],
          work_experience: [],
          education: [],
          skills: [],
          awards: [],
          publications: [],
        }),
      }),
    );
    await expect(fetchPortfolioContent()).resolves.toBeNull();
  });

  it("fetches popular articles for engagement sorting", async () => {
    vi.stubEnv("PUBLIC_YARBA_API_URL", "https://api.yarba.app");
    vi.stubEnv("PUBLIC_YARBA_PORTFOLIO_SUBDOMAIN", "Muja");

    const items = [
      { slug: "genoformer", score: 42, views: 30, pdfDownloads: 4, doiClicks: 1, repoClicks: 1 },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ items }),
      }),
    );

    await expect(fetchPopularArticles()).resolves.toEqual(items);
    expect(fetch).toHaveBeenCalledWith(
      "https://api.yarba.app/api/v1/public/portfolio/analytics/popular?subdomain=muja&site=blog&days=30",
      expect.objectContaining({ method: "GET" }),
    );
  });
});
