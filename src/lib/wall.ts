import type { GithubRepo } from "../types/github";
import type { YarbaPortfolioContent } from "../types/yarba";
import type { Writing } from "./chronology";
import { safeHttpUrl } from "./portfolioFacts";
import { formatPublicationDate } from "./publicationDate";

export const districts = {
  roles: { name: "Roles", color: "#58f6ce", scale: "responsibilities" },
  projects: { name: "Projects", color: "#bf90ff", scale: "project highlights" },
  repos: { name: "Repos", color: "#64bdff", scale: "repository size (log)" },
  papers: { name: "Papers", color: "#ffb677", scale: "reading time" },
};
export type District = keyof typeof districts;
export const kinds = Object.keys(districts) as District[];
export interface WallItem {
  id: string;
  kind: District;
  title: string;
  value: string;
  note: string;
  href: string;
  weight: number;
  source: string;
}
const words = new Map(
  Object.entries({
    two: "2",
    three: "3",
    four: "4",
    five: "5",
    six: "6",
    seven: "7",
    eight: "8",
    nine: "9",
    ten: "10",
  }),
);
// Only show a number when its measure or unit accompanies it in the source.
export function highlight(lines: string[]) {
  const text = lines.join(" ");
  const detection =
    /object detection from (\d+(?:\.\d+)?%)\s*(?:\([^)]*\)\s*)?to (\d+(?:\.\d+)?%)/i.exec(text);
  if (detection)
    return {
      value: `${detection[1]} → ${detection[2]}`,
      note: `Object detection · ${text.includes("YOLO") ? "YOLO" : "baseline vs. new model"}`,
    };
  const score = /([\w-]+) PR-AUC from (\d+\.\d+) to (\d+\.\d+)/i.exec(text);
  if (score) return { value: `${score[2]} → ${score[3]}`, note: `${score[1]} PR-AUC` };
  const team = /led a (\d+|\w+)-engineer team/i.exec(text);
  if (team) {
    const n = words.get(team[1].toLowerCase()) ?? team[1];
    if (/^\d+$/.test(n)) return { value: `${n} engineers`, note: "Team leadership" };
  }
  const measurement =
    /\b(\d[\d,]*(?:\.\d+)?(?:[MBK])?)\s+(endpoints|countries|mailbox folders|skill levels|customers|events|repositories|languages|images|users|datasets|ciphers|models)\b/i.exec(
      text,
    );
  if (measurement) return { value: measurement[0], note: "" };
  const accuracy = /\b\d+(?:\.\d+)?% (?:F1 score|accuracy|precision|recall)\b/i.exec(text);
  if (accuracy) return { value: accuracy[0], note: "" };
  const stages = /\b(\d+)-stage\b/i.exec(text);
  if (stages) return { value: `${stages[1]} stages`, note: "" };
  return null;
}

export function buildWall(
  content: YarbaPortfolioContent | null,
  repos: GithubRepo[],
  writing: Writing[],
) {
  const items: WallItem[] = [];
  const skills = [...new Set(content?.skills.flatMap((c) => c.skills) ?? [])]
    .filter((s) => s.length > 1 && s.length <= 20)
    .map((s) => ({
      s,
      pattern: new RegExp(`(^|[^\\w])${s.replace(/[.*+?^{}$()|[\]\\]/g, "\\$&")}(?=$|[^\\w])`, "i"),
    }));
  const tools = (text: string) =>
    skills
      .filter(({ pattern }) => pattern.test(text))
      .slice(0, 3)
      .map(({ s }) => s)
      .join(" · ");
  content?.work_experience.forEach((job, i) => {
    const result = highlight(job.responsibilities);
    items.push({
      kind: "roles",
      id: `job-${i}`,
      title: job.company,
      value: result?.value || job.job_title,
      note: result?.note || tools(job.responsibilities.join(" ")) || job.location,
      source: `YARBA · ${job.time}`,
      href: `#job-${i}`,
      weight: job.responsibilities.length,
    });
  });
  content?.projects.forEach((p, i) => {
    const result = highlight(p.bullet_points);
    const stack = tools(p.bullet_points.join(" "));
    items.push({
      kind: "projects",
      id: `project-${i}`,
      title: p.name.replace(/^NFS Most Wanted\b/i, "Need for Speed: Most Wanted (NFS)"),
      value: result?.value || stack || p.date || "Project",
      note: result ? stack || p.date : "",
      source: `YARBA · ${p.date}`,
      href: `#project-${i}`,
      weight: p.bullet_points.length,
    });
  });
  for (const repo of repos) {
    const href = safeHttpUrl(repo.html_url);
    if (!href || repo.fork) continue;
    items.push({
      kind: "repos",
      id: `repo-${repo.name}`,
      title: repo.name,
      value: repo.language || "Repository",
      note: `${repo.stargazers_count} stars${repo.size != null ? ` · ${repo.size.toLocaleString("en-US")} KB` : ""}`,
      href,
      source: `GitHub · ${repo.pushed_at ? `pushed ${repo.pushed_at.slice(0, 10)}` : "public"}`,
      weight: Math.log2((repo.size ?? 0) + 1),
    });
  }
  for (const paper of writing) {
    if (!paper.href.startsWith("/papers/")) continue;
    const displayDate = formatPublicationDate(paper.date);
    items.push({
      kind: "papers",
      id: paper.href,
      title: paper.title,
      value: paper.minutes ? `${paper.minutes} min read` : displayDate,
      note: paper.tags?.slice(0, 2).join(" · ") ?? "",
      href: paper.href,
      source: `Research · ${displayDate}`,
      weight: paper.minutes ?? 1,
    });
  }
  return items;
}

export function playlist(items: WallItem[]) {
  const queues = kinds.map((kind) => items.filter((i) => i.kind === kind));
  const result: WallItem[] = [];
  const featured = [
    queues[0].find((i) => i.note.startsWith("Object detection")),
    queues[1].find((i) => /YARBA/.test(i.title)),
    queues[2][0],
    queues[0][0],
    queues[3][0],
  ];
  for (const item of featured) if (item && !result.includes(item)) result.push(item);
  for (let i = 0; i < Math.max(...queues.map((q) => q.length)); i++) {
    for (const q of queues) if (q[i] && !featured.includes(q[i])) result.push(q[i]);
  }
  return result;
}
