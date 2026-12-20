import type { PopularArticleItem, YarbaPortfolioContent } from "../types/yarba";

const REQUEST_TIMEOUT_MS = 10000;

export function getYarbaConfig() {
  const apiUrl = import.meta.env.PUBLIC_YARBA_API_URL?.replace(/\/$/, "");
  const subdomain = import.meta.env.PUBLIC_YARBA_PORTFOLIO_SUBDOMAIN?.trim().toLowerCase();
  const token = import.meta.env.PUBLIC_YARBA_PORTFOLIO_TOKEN?.trim();
  return { apiUrl, subdomain, token };
}

export async function fetchPortfolioContent(
  signal?: AbortSignal,
): Promise<YarbaPortfolioContent | null> {
  const { apiUrl, token } = getYarbaConfig();
  if (!apiUrl || !token || typeof fetch !== "function") return null;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      return null;
    }
    signal.addEventListener("abort", onAbort, { once: true });
  }

  try {
    const response = await fetch(`${apiUrl}/api/v1/public/portfolio/content`, {
      method: "GET",
      headers: {
        "X-Portfolio-Site-Token": token,
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const {
      personal,
      career_summary,
      life_story,
      work_experience,
      education,
      skills,
      projects,
      awards,
      publications,
    } = (await response.json()) as YarbaPortfolioContent;
    if (
      !personal ||
      typeof personal !== "object" ||
      ![work_experience, education, skills, projects, awards, publications].every(Array.isArray) ||
      projects.some(
        (project) => typeof project?.name !== "string" || !Array.isArray(project.bullet_points),
      ) ||
      skills.some((group) => typeof group?.category !== "string" || !Array.isArray(group.skills)) ||
      work_experience.some((job) => !Array.isArray(job?.responsibilities)) ||
      education.some((degree) => !Array.isArray(degree?.transcript))
    )
      return null;
    return {
      personal,
      career_summary,
      life_story,
      work_experience,
      education,
      skills,
      projects,
      awards,
      publications,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener("abort", onAbort);
    }
  }
}

export async function fetchPopularArticles({
  days = 30,
  site = "blog",
  signal,
}: {
  days?: number;
  site?: "blog" | "portfolio";
  signal?: AbortSignal;
} = {}): Promise<PopularArticleItem[]> {
  const { apiUrl, subdomain } = getYarbaConfig();
  if (!apiUrl || !subdomain || typeof fetch !== "function") return [];

  const params = new URLSearchParams({
    subdomain,
    site,
    days: String(days),
  });

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      return [];
    }
    signal.addEventListener("abort", onAbort, { once: true });
  }

  try {
    const response = await fetch(`${apiUrl}/api/v1/public/portfolio/analytics/popular?${params}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) return [];
    const data = (await response.json()) as { items?: PopularArticleItem[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener("abort", onAbort);
    }
  }
}
