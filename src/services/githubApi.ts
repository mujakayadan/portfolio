import type { GithubRepo } from "../types/github";

const REQUEST_TIMEOUT_MS = 10000;

export async function fetchPublicRepos(login: string, signal?: AbortSignal): Promise<GithubRepo[]> {
  const trimmed = login.trim();
  if (!trimmed || typeof fetch !== "function") return [];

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
    const url = `https://api.github.com/users/${encodeURIComponent(trimmed)}/repos?per_page=100&sort=pushed`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
      },
      signal: controller.signal,
    });
    if (!response.ok) return [];
    const data: unknown = await response.json();
    if (!Array.isArray(data)) return [];
    const repos: GithubRepo[] = [];
    for (const repo of data) {
      if (
        repo?.fork !== false ||
        typeof repo.name !== "string" ||
        typeof repo.html_url !== "string"
      )
        continue;
      repos.push({
        name: repo.name,
        html_url: repo.html_url,
        fork: false,
        language: typeof repo.language === "string" ? repo.language : null,
        description: typeof repo.description === "string" ? repo.description : null,
        stargazers_count: Number.isSafeInteger(repo.stargazers_count) ? repo.stargazers_count : 0,
        pushed_at: typeof repo.pushed_at === "string" ? repo.pushed_at : "",
        topics: Array.isArray(repo.topics)
          ? repo.topics.filter((tag: unknown) => typeof tag === "string")
          : [],
      });
    }
    return repos;
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener("abort", onAbort);
    }
  }
}
