import type { GithubActivity, GithubFeed, GithubRepo } from "../types/github";

async function read(login: string, resource: string, signal?: AbortSignal) {
  if (!login || typeof fetch !== "function" || signal?.aborted) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  try {
    const response = await fetch(
      `https://api.github.com/users/${encodeURIComponent(login)}/${resource}`,
      {
        method: "GET",
        headers: { Accept: "application/vnd.github+json" },
        signal: controller.signal,
      },
    );
    if (!response.ok) return null;
    const data: unknown = await response.json();
    if (!Array.isArray(data)) return null;
    return { data, next: response.headers?.get("link")?.includes('rel="next"') };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}

// Request only public data. A failed page must never become a partial total.
export async function fetchPublicRepos(login: string, signal?: AbortSignal): Promise<GithubRepo[]> {
  const repos = new Map<string, GithubRepo>();
  for (let page = 1; page <= 20; page++) {
    const result = await read(
      login.trim(),
      `repos?per_page=100&sort=pushed${page === 1 ? "" : `&page=${page}`}`,
      signal,
    );
    if (!result) return [];
    for (const repo of result.data) {
      if (
        repo?.fork !== false ||
        repo.private ||
        typeof repo.name !== "string" ||
        typeof repo.html_url !== "string"
      )
        continue;
      repos.set(repo.name, {
        name: repo.name,
        html_url: repo.html_url,
        fork: false,
        language: typeof repo.language === "string" ? repo.language : null,
        description: typeof repo.description === "string" ? repo.description : null,
        stargazers_count: Number.isSafeInteger(repo.stargazers_count) ? repo.stargazers_count : 0,
        size: Number.isSafeInteger(repo.size) && repo.size >= 0 ? repo.size : undefined,
        pushed_at: typeof repo.pushed_at === "string" ? repo.pushed_at : "",
        topics: Array.isArray(repo.topics)
          ? repo.topics.filter((t: unknown) => typeof t === "string")
          : [],
      });
    }
    if (!result.next) return Array.from(repos.values());
  }
  return [];
}

export async function fetchPublicActivity(
  login: string,
  signal?: AbortSignal,
): Promise<GithubFeed | null> {
  const result = await read(login.trim(), "events/public?per_page=100", signal);
  if (!result) return null;
  const items: GithubActivity[] = [];
  const seen = new Set<string>();
  for (const e of result.data) {
    if (
      e?.public !== true ||
      typeof e.id !== "string" ||
      seen.has(e.id) ||
      !Number.isFinite(Date.parse(e.created_at))
    )
      continue;
    const repo = e.repo?.name;
    if (typeof repo !== "string" || !/^[\w-]+\/[\w.-]+$/.test(repo) || /\/\.{1,2}$/.test(repo))
      continue;
    let href = `https://github.com/${repo}`;
    const payload = e.payload;
    let action = "";
    if (e.type === "PushEvent") {
      action = "Pushed";
      if (/^[a-f0-9]{40}$/.test(payload?.head)) href += `/commit/${payload.head}`;
    } else if (e.type === "PullRequestEvent" || e.type === "IssuesEvent") {
      const pr = e.type === "PullRequestEvent";
      const number = pr
        ? (payload?.number ?? payload?.pull_request?.number)
        : payload?.issue?.number;
      if (!Number.isSafeInteger(number)) continue;
      const what = pr ? "PR" : "issue";
      const verb =
        payload.action === "closed" && payload.pull_request?.merged ? "merged" : payload.action;
      if (!["merged", "opened", "closed", "reopened"].includes(verb)) continue;
      action = `${verb[0].toUpperCase() + verb.slice(1)} ${what} #${number}`;
      href += (pr ? "/pull/" : "/issues/") + number;
    } else if (e.type === "CreateEvent" && payload?.ref_type === "repository")
      action = "Created repo";
    else if (e.type === "ReleaseEvent" && payload?.action === "published") {
      action = "Released";
      href += "/releases";
    } else continue;
    seen.add(e.id);
    items.push({ id: e.id, repo, action, href, time: new Date(e.created_at).toISOString() });
  }
  items.sort((a, b) => b.time.localeCompare(a.time));
  return { items: items.slice(0, 24), checked: new Date().toISOString() };
}
