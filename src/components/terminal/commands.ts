import { derivePortfolioFacts, githubLogin, safeHttpUrl } from "../../lib/portfolioFacts";
import type { GithubRepo } from "../../types/github";
import type { YarbaPortfolioContent } from "../../types/yarba";

export interface TerminalHeroProps {
  content: YarbaPortfolioContent | null;
  repos: GithubRepo[];
  paperCount: number;
}

type LineTone = "default" | "cyan" | "violet" | "emerald" | "muted" | "error";

export interface TerminalLine {
  text: string;
  tone?: LineTone;
  href?: string;
}
export const commands = [
  "help",
  "whoami",
  "uptime",
  "ps",
  "git log",
  "ls projects",
  "cat",
  "grep",
  "ask",
  "repos",
  "skills",
  "trace",
  "papers",
  "call",
  "open",
  "clear",
  "exit",
];
export const destinations = ["projects", "experience", "contact", "papers", "system", "arcade"];
function shortCommitHash(seed: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0").slice(0, 7);
}

function formatDate(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso;
  return new Date(parsed).toISOString().slice(0, 10);
}

function formatCategoryLabel(raw: string): string {
  return raw.replace(/[_-]+/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function runCommand(
  { content, repos, paperCount }: TerminalHeroProps,
  raw: string,
): TerminalLine[] {
  const trimmed = raw.trim();
  const cmd = trimmed.toLowerCase();
  const facts = content ? derivePortfolioFacts(content, repos) : null;
  const ownRepos = repos
    .filter((repo) => repo.fork !== true)
    .sort((a, b) => Date.parse(b.pushed_at) - Date.parse(a.pushed_at));
  const login = githubLogin(content);

  const personal = content?.personal ?? null;
  const githubUrl = safeHttpUrl(personal?.github);
  const linkedinUrl = safeHttpUrl(personal?.linkedin);

  const summaryText =
    content?.career_summary?.default_summary.trim().replace(/^A AI/, "An AI") || null;

  let lineDrafts: TerminalLine[];
  if (cmd === "help") {
    lineDrafts = [
      { text: "Portfolio shell  ·  commands", tone: "cyan" },
      { text: "  whoami       — identity, headline, and profile links" },
      { text: "  uptime       — experience span, role count, and latest push" },
      { text: "  ps           — currently active role process" },
      { text: "  git log      — work timeline rendered as commits" },
      { text: "  ls projects  — list registered projects from YARBA" },
      { text: "  cat <name>   — inspect one project's details and link" },
      { text: "  grep <term>  — search across work, projects and papers" },
      { text: "  ask <text>   — open an editable chat question" },
      { text: "  repos        — latest public non-fork GitHub repositories" },
      { text: "  skills       — skill categories from YARBA" },
      { text: "  trace        — request path across YARBA -> SSG -> CloudFront" },
      { text: "  papers       — indexed research archive summary" },
      { text: "  call         — start an AI video call" },
      { text: "  open <page>  — projects, experience, contact, papers, system, arcade" },
      { text: "  exit         — return to the site (Esc)" },
      { text: "  clear        — wipe terminal buffer", tone: "muted" },
    ];
  } else if (cmd === "whoami") {
    if (!content || !facts) {
      lineDrafts = [{ text: "whoami: YARBA profile snapshot unavailable.", tone: "error" }];
    } else {
      lineDrafts = [];
      if (facts.fullName) lineDrafts.push({ text: `USER     :: ${facts.fullName}`, tone: "cyan" });
      if (facts.headlineTitle) {
        lineDrafts.push({ text: `TITLE    :: ${facts.headlineTitle}`, tone: "violet" });
      }
      if (summaryText) lineDrafts.push({ text: `SUMMARY  :: ${summaryText}` });
      if (login) lineDrafts.push({ text: `HANDLE   :: @${login}`, tone: "muted" });
      if (githubUrl) {
        lineDrafts.push({ text: `GITHUB   :: ${githubUrl}`, tone: "emerald", href: githubUrl });
      }
      if (linkedinUrl) {
        lineDrafts.push({
          text: `LINKEDIN :: ${linkedinUrl}`,
          tone: "emerald",
          href: linkedinUrl,
        });
      }
      if (lineDrafts.length === 0) {
        lineDrafts.push({ text: "whoami: profile fields are empty.", tone: "muted" });
      }
    }
  } else if (cmd === "uptime") {
    if (!facts) {
      lineDrafts = [{ text: "uptime: YARBA snapshot unavailable.", tone: "error" }];
    } else {
      const expText = facts.yearsOfExperience ? `${facts.yearsOfExperience} years` : "unspecified";
      lineDrafts = [
        { text: `UPTIME   :: ${expText}`, tone: "emerald" },
        {
          text: `LOAD     :: ${facts.roleCount} roles across ${facts.companyCount} companies · ${facts.repoCount} public repos`,
          tone: "cyan",
        },
        {
          text: facts.latestPush
            ? `LAST_PUSH:: ${formatDate(facts.latestPush)}`
            : "LAST_PUSH:: none reported",
          tone: "muted",
        },
      ];
    }
  } else if (cmd === "ps") {
    const role = facts?.currentRole ?? null;
    if (!role) {
      lineDrafts = [{ text: "ps: no active role process in snapshot.", tone: "muted" }];
    } else {
      const loc = role.location.trim();
      lineDrafts = [
        { text: "PID   STATE    ROLE                         HOST", tone: "muted" },
        {
          text: `1001  RUNNING  ${role.job_title}  @${role.company}${loc ? ` (${loc})` : ""}`,
          tone: "emerald",
        },
        { text: `STARTED :: ${role.time}`, tone: "cyan" },
        ...(role.responsibilities.length > 0
          ? [{ text: `CMD     :: ${role.responsibilities[0]}`, tone: "default" as const }]
          : []),
      ];
    }
  } else if (cmd === "git log") {
    const experiences = content?.work_experience ?? [];
    if (experiences.length === 0) {
      lineDrafts = [{ text: "git log: no work history entries in snapshot.", tone: "muted" }];
    } else {
      lineDrafts = [];
      for (const exp of experiences) {
        const sha = shortCommitHash(`${exp.company}:${exp.job_title}:${exp.time}`);
        lineDrafts.push({
          text: `commit ${sha}  ${exp.job_title} @ ${exp.company}`,
          tone: "cyan",
        });
        lineDrafts.push({
          text: `Date:   ${exp.time}${exp.location ? ` · ${exp.location}` : ""}`,
          tone: "muted",
        });
        if (exp.responsibilities.length > 0) {
          lineDrafts.push({
            text: `    ${exp.responsibilities[0]}`,
          });
        }
      }
    }
  } else if (cmd === "ls projects") {
    const projects = content?.projects ?? [];
    if (projects.length === 0) {
      lineDrafts = [{ text: "ls projects: no projects available.", tone: "muted" }];
    } else {
      lineDrafts = [
        { text: `PROJECTS (${projects.length}):`, tone: "cyan" },
        ...projects.map((proj) => ({
          text: `  ${proj.date ? `[${proj.date}] ` : ""}${proj.name}${proj.link ? "  ↗" : ""}`,
          tone: "default" as const,
        })),
        { text: "Use cat followed by part of a project name.", tone: "muted" },
      ];
    }
  } else if (cmd === "grep" || cmd.startsWith("grep ")) {
    const term = cmd.slice(5).trim();
    if (!term) return [{ text: "usage: grep <term>" }];
    const docs = [
      ...(content?.work_experience ?? []).map((job) => ({
        section: "work",
        title: job.company,
        fields: [job.job_title, ...job.responsibilities],
      })),
      ...(content?.projects ?? []).map((proj) => ({
        section: "projects",
        title: proj.name,
        fields: proj.bullet_points,
      })),
      ...(content?.publications ?? []).map((paper) => ({
        section: "publications",
        title: paper.name,
        fields: [paper.publisher],
      })),
      ...(content?.skills ?? []).map((s) => ({
        section: "skills",
        title: s.category,
        fields: s.skills,
      })),
    ];
    lineDrafts = docs.flatMap(({ section, title, fields }) => {
      const match = [title, ...fields].find((f) => f.toLowerCase().includes(term));
      if (!match) return [];
      return [
        { text: `${section}/${title}`, tone: "cyan" as const },
        ...(match === title ? [] : [{ text: `  ${match}` }]),
      ];
    });
    if (!lineDrafts.length) return [{ text: "No matches in the public profile.", tone: "muted" }];
  } else if (cmd === "cat") {
    lineDrafts = [{ text: "usage: cat <project-name>  (see 'ls projects')", tone: "muted" }];
  } else if (cmd.startsWith("cat ")) {
    const query = trimmed.slice(4).trim().toLowerCase();
    const projects = content?.projects ?? [];
    const match =
      projects.find((proj) => proj.name.toLowerCase() === query) ||
      projects.find((proj) => proj.name.toLowerCase().includes(query));
    if (!match) {
      lineDrafts = [
        {
          text: `cat: '${trimmed.slice(4).trim()}': no such project. try 'ls projects'.`,
          tone: "error",
        },
      ];
    } else {
      const safeLink = safeHttpUrl(match.link);
      lineDrafts = [
        {
          text: `${match.name}${match.date ? ` [${match.date}]` : ""}`,
          tone: "cyan",
        },
        ...match.bullet_points.map((point) => ({ text: `  + ${point}` })),
        ...(safeLink ? [{ text: `-> ${safeLink}`, tone: "emerald" as const, href: safeLink }] : []),
      ];
    }
  } else if (cmd === "repos") {
    if (ownRepos.length === 0) {
      lineDrafts = [{ text: "repos: no public repositories loaded.", tone: "muted" }];
    } else {
      const langLine =
        facts && facts.topLanguages.length > 0
          ? facts.topLanguages.map((item) => `${item.language} (${item.count})`).join(", ")
          : null;
      lineDrafts = [
        {
          text: `REPOS (${ownRepos.length} non-fork public${login ? ` · @${login}` : ""}):`,
          tone: "cyan",
        },
        ...(langLine ? [{ text: `LANGS    :: ${langLine}`, tone: "violet" as const }] : []),
        ...ownRepos.slice(0, 8).map((repo) => {
          const lang = repo.language ? ` [${repo.language}]` : "";
          const stars = repo.stargazers_count > 0 ? ` ★${repo.stargazers_count}` : "";
          const pushed = repo.pushed_at ? ` · ${formatDate(repo.pushed_at)}` : "";
          const safeRepoUrl = safeHttpUrl(repo.html_url);
          return safeRepoUrl
            ? {
                text: `  ${repo.name}${lang}${stars}${pushed}`,
                tone: "emerald" as const,
                href: safeRepoUrl,
              }
            : {
                text: `  ${repo.name}${lang}${stars}${pushed}`,
                tone: "emerald" as const,
              };
        }),
      ];
    }
  } else if (cmd === "skills") {
    const skillGroups = content?.skills ?? [];
    if (skillGroups.length === 0) {
      lineDrafts = [{ text: "skills: no skill categories in snapshot.", tone: "muted" }];
    } else {
      lineDrafts = skillGroups.map((group) => ({
        text: `${formatCategoryLabel(group.category).padEnd(18, " ")} :: ${group.skills.join(", ")}`,
        tone: "cyan" as const,
      }));
    }
  } else if (cmd === "trace") {
    lineDrafts = [
      { text: "REQUEST TRACE :: visitor -> CloudFront edge -> S3 static bundle", tone: "cyan" },
      { text: "  build.01  YARBA API (/api/v1/public/portfolio/content) -> Astro 7 SSG" },
      { text: "  build.02  GitHub API (/users/<login>/repos) -> public repo snapshot" },
      { text: "  build.03  paper repos -> LaTeX AST -> KaTeX + static /papers/*" },
      { text: "  edge.04   S3 -> CloudFront viewer-request index routing", tone: "violet" },
      { text: "  live.05   client refresh + /chat + sendBeacon telemetry", tone: "emerald" },
      { text: "-> Inspect interactive topology at /system", tone: "cyan", href: "/system" },
    ];
  } else if (cmd === "papers") {
    lineDrafts = [
      {
        text: `ARCHIVE  :: ${paperCount} research papers and technical notes indexed.`,
        tone: "cyan",
      },
      {
        text: "-> Browse full archive at /papers",
        tone: "emerald",
        href: "/papers",
      },
    ];
  } else if (cmd === "sudo hire muja") {
    return [{ text: "[sudo] password waived for good taste.", href: "#contact" }];
  } else if (cmd === "open") {
    return [{ text: `usage: open ${destinations.join(" | ")}` }];
  } else if (cmd === "rm -rf /" || cmd === "sudo rm -rf /") {
    lineDrafts = [
      {
        text: "rm: cannot remove '/': filesystem is immutable S3 behind CloudFront. Nice try.",
        tone: "error",
      },
    ];
  } else {
    lineDrafts = [
      {
        text: `sh: ${trimmed}: command not found. Run 'help'.`,
        tone: "error",
      },
    ];
  }

  return lineDrafts;
}
