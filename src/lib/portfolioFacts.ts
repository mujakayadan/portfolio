import type { GithubRepo } from "../types/github";
import type { YarbaPortfolioContent, YarbaWorkExperience } from "../types/yarba";

const GITHUB_LOGIN_PATTERN = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const SAFE_EMAIL_PATTERN = /^[^\s@?&#/]+@[^\s@?&#/]+\.[^\s@?&#/]+$/;

export interface LanguageCount {
  language: string;
  count: number;
}

export interface PortfolioFacts {
  fullName: string | null;
  headlineTitle: string | null;
  yearsOfExperience: string | null;
  roleCount: number;
  companyCount: number;
  currentRole: YarbaWorkExperience | null;
  topSkills: string[];
  yarbaPublicationCount: number;
  repoCount: number;
  topLanguages: LanguageCount[];
  latestPush: string | null;
}

function normalizeText(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function safeHttpUrl(raw: string | null | undefined): string | null {
  const trimmed = normalizeText(raw);
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function safeEmail(raw: string | null | undefined): string | null {
  const trimmed = normalizeText(raw);
  if (!trimmed) return null;
  return SAFE_EMAIL_PATTERN.test(trimmed) ? trimmed : null;
}

export function githubLogin(content: YarbaPortfolioContent | null): string | null {
  const raw = normalizeText(content?.personal.github);
  if (!raw) return null;

  if (raw.includes("://") || raw.toLowerCase().startsWith("github.com/")) {
    const candidate = raw.includes("://") ? raw : `https://${raw}`;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
      const hostname = parsed.hostname.toLowerCase();
      if (hostname !== "github.com" && hostname !== "www.github.com") return null;
      const segment = parsed.pathname.split("/").filter(Boolean)[0];
      if (!segment) return null;
      return GITHUB_LOGIN_PATTERN.test(segment) ? segment : null;
    } catch {
      return null;
    }
  }

  const handle = raw.startsWith("@") ? raw.slice(1) : raw;
  return GITHUB_LOGIN_PATTERN.test(handle) ? handle : null;
}

export function derivePortfolioFacts(
  content: YarbaPortfolioContent,
  repos: GithubRepo[],
): PortfolioFacts {
  const fullName = normalizeText(content.personal.full_name);
  const headlineTitle = normalizeText(content.career_summary?.default_job_title);
  const yearsOfExperience = normalizeText(content.career_summary?.years_of_experience);

  const experiences = content.work_experience;
  const roleCount = experiences.length;

  const companies = new Set<string>();
  for (const exp of experiences) {
    const name = normalizeText(exp.company);
    if (name) companies.add(name.toLowerCase());
  }
  const companyCount = companies.size;

  const currentRole =
    experiences.find((exp) => exp.time.toLowerCase().includes("present")) ||
    (experiences.length > 0 ? experiences[0] : null);

  const seenSkills = new Set<string>();
  const topSkills: string[] = [];
  for (const group of content.skills) {
    for (const skill of group.skills) {
      const trimmed = normalizeText(skill);
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seenSkills.has(key)) continue;
      seenSkills.add(key);
      topSkills.push(trimmed);
      if (topSkills.length >= 8) break;
    }
    if (topSkills.length >= 8) break;
  }

  const ownRepos = repos.filter((repo) => repo.fork !== true);
  const repoCount = ownRepos.length;

  const languageCounts = new Map<string, number>();
  let latestPush: string | null = null;
  let latestPushMs = Number.NEGATIVE_INFINITY;

  for (const repo of ownRepos) {
    const lang = normalizeText(repo.language);
    if (lang) {
      languageCounts.set(lang, (languageCounts.get(lang) || 0) + 1);
    }

    const pushedAt = normalizeText(repo.pushed_at);
    if (pushedAt) {
      const parsedMs = Date.parse(pushedAt);
      if (!Number.isNaN(parsedMs) && parsedMs > latestPushMs) {
        latestPushMs = parsedMs;
        latestPush = pushedAt;
      }
    }
  }

  const topLanguages: LanguageCount[] = Array.from(languageCounts.entries())
    .map(([language, count]) => ({ language, count }))
    .sort((a, b) => b.count - a.count || a.language.localeCompare(b.language))
    .slice(0, 5);

  return {
    fullName,
    headlineTitle,
    yearsOfExperience,
    roleCount,
    companyCount,
    currentRole,
    topSkills,
    yarbaPublicationCount: content.publications.length,
    repoCount,
    topLanguages,
    latestPush,
  };
}
