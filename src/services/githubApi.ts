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
    return (data as GithubRepo[]).filter((repo) => repo.fork !== true);
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener("abort", onAbort);
    }
  }
}
