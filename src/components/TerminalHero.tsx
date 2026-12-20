import { type FormEvent, type KeyboardEvent, useRef, useState } from "react";
import { derivePortfolioFacts, githubLogin, safeHttpUrl } from "../lib/portfolioFacts";
import type { GithubRepo } from "../types/github";
import type { YarbaPortfolioContent } from "../types/yarba";

export interface TerminalHeroProps {
  content: YarbaPortfolioContent | null;
  repos: GithubRepo[];
  paperCount: number;
}

type LineTone = "default" | "cyan" | "violet" | "emerald" | "muted" | "error";

interface TerminalLine {
  id: string;
  text: string;
  tone?: LineTone;
  href?: string;
}

interface TerminalEntry {
  id: number;
  command: string;
  lines: TerminalLine[];
}

const PROMPT = "muja@control-plane";

const QUICK_COMMANDS = [
  "help",
  "whoami",
  "uptime",
  "ps",
  "git log",
  "ls projects",
  "repos",
  "skills",
  "trace",
  "papers",
  "call",
  "clear",
] as const;

function makeLines(
  prefix: string,
  items: Array<{ text: string; tone?: LineTone; href?: string }>,
): TerminalLine[] {
  return items.map((item, idx) => ({
    id: `${prefix}-${idx}`,
    ...item,
  }));
}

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

function buildBootEntry(content: YarbaPortfolioContent | null, repos: GithubRepo[]): TerminalEntry {
  if (!content) {
    return {
      id: 1,
      command: "systemctl status muja-control-plane",
      lines: makeLines("boot", [
        {
          text: "DEGRADED // YARBA content snapshot unavailable.",
          tone: "error",
        },
        {
          text: `${repos.filter((repo) => repo.fork !== true).length} public GitHub repos loaded. Type 'help' for commands.`,
          tone: "muted",
        },
      ]),
    };
  }

  const facts = derivePortfolioFacts(content, repos);
  const identityParts = [facts.fullName, facts.headlineTitle].filter(
    (part): part is string => part !== null,
  );
  const headlineText = identityParts.length > 0 ? identityParts.join(" — ") : "operator";
  const yearsSuffix = facts.yearsOfExperience ? ` · ${facts.yearsOfExperience} yrs` : "";

  const lines: Array<{ text: string; tone?: LineTone }> = [
    {
      text: `ONLINE // ${headlineText}${yearsSuffix}`,
      tone: "emerald",
    },
  ];

  if (facts.currentRole) {
    lines.push({
      text: `active: ${facts.currentRole.job_title} @ ${facts.currentRole.company} [${facts.currentRole.time}]`,
      tone: "cyan",
    });
  }

  lines.push({
    text: "Run 'help' or pick a chip below. Visitor session traced through MUJA//OS.",
    tone: "muted",
  });

  return {
    id: 1,
    command: "systemctl status muja-control-plane",
    lines: makeLines("boot", lines),
  };
}

function safeAvatarSrc(raw: string | null | undefined): string {
  const httpUrl = safeHttpUrl(raw);
  if (httpUrl) return httpUrl;
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  return "/logo.webp";
}

function dispatchCallEvent(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("muja:call"));
  }
}

export const TerminalHero = ({ content, repos, paperCount }: TerminalHeroProps) => {
  const [inputValue, setInputValue] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const nextIdRef = useRef(2);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const outputRef = useRef<HTMLDivElement | null>(null);
  const [entries, setEntries] = useState<TerminalEntry[]>(() => [buildBootEntry(content, repos)]);

  const facts = content ? derivePortfolioFacts(content, repos) : null;
  const ownRepos = repos
    .filter((repo) => repo.fork !== true)
    .sort((a, b) => Date.parse(b.pushed_at) - Date.parse(a.pushed_at));
  const login = githubLogin(content);

  const personal = content?.personal ?? null;
  const githubUrl = safeHttpUrl(personal?.github);
  const linkedinUrl = safeHttpUrl(personal?.linkedin);
  const avatarSrc = safeAvatarSrc(personal?.profile_picture_url);
  const summaryText = content?.career_summary?.default_summary.trim() || null;

  const executeCommand = (rawCommand: string) => {
    const trimmed = rawCommand.trim();
    if (!trimmed) return;

    const cmd = trimmed.toLowerCase();
    setHistory((prev) => [trimmed, ...prev.slice(0, 24)]);
    setHistoryCursor(-1);
    setInputValue("");

    if (cmd === "clear") {
      setEntries([]);
      return;
    }

    const id = nextIdRef.current++;
    const prefix = `e-${id}`;
    let lineDrafts: Array<{ text: string; tone?: LineTone; href?: string }>;

    if (cmd === "help") {
      lineDrafts = [
        { text: "CONTROL PLANE COMMANDS:", tone: "cyan" },
        { text: "  whoami       — identity, headline, and profile links" },
        { text: "  uptime       — experience span, role count, and latest push" },
        { text: "  ps           — currently active role process" },
        { text: "  git log      — work timeline rendered as commits" },
        { text: "  ls projects  — list registered projects from YARBA" },
        { text: "  cat <name>   — inspect one project's details and link" },
        { text: "  repos        — latest public non-fork GitHub repositories" },
        { text: "  skills       — skill categories from YARBA" },
        { text: "  trace        — request path across YARBA -> SSG -> CloudFront" },
        { text: "  papers       — indexed research archive summary" },
        { text: "  call         — ring muja.agent handset" },
        { text: "  clear        — wipe terminal buffer", tone: "muted" },
      ];
    } else if (cmd === "whoami") {
      if (!content || !facts) {
        lineDrafts = [{ text: "whoami: YARBA profile snapshot unavailable.", tone: "error" }];
      } else {
        lineDrafts = [];
        if (facts.fullName)
          lineDrafts.push({ text: `USER     :: ${facts.fullName}`, tone: "cyan" });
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
        const expText = facts.yearsOfExperience
          ? `${facts.yearsOfExperience} years`
          : "unspecified";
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
        lineDrafts = [{ text: "ls projects: registry is empty.", tone: "muted" }];
      } else {
        lineDrafts = [
          { text: `PROJECTS (${projects.length}):`, tone: "cyan" },
          ...projects.map((proj) => ({
            text: `  ${proj.date ? `[${proj.date}] ` : ""}${proj.name}${proj.link ? "  ↗" : ""}`,
            tone: "default" as const,
          })),
          { text: "Tip: run 'cat <project>' to inspect one.", tone: "muted" },
        ];
      }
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
          ...(safeLink
            ? [{ text: `-> ${safeLink}`, tone: "emerald" as const, href: safeLink }]
            : []),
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
    } else if (cmd === "call") {
      dispatchCallEvent();
      lineDrafts = [
        {
          text: "[RING] dispatching muja:call -> opening agent handset.",
          tone: "emerald",
        },
      ];
    } else if (cmd === "sudo hire muja") {
      const contactEl = typeof document !== "undefined" ? document.getElementById("contact") : null;
      if (contactEl && typeof contactEl.scrollIntoView === "function") {
        contactEl.scrollIntoView({ behavior: "smooth" });
      }
      lineDrafts = [
        {
          text: "[sudo] password waived for good taste. Routing you to #contact.",
          tone: "emerald",
          href: "#contact",
        },
      ];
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

    setEntries((prev) => [
      ...prev.slice(-7),
      { id, command: trimmed, lines: makeLines(prefix, lineDrafts) },
    ]);

    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => {
        if (outputRef.current) {
          outputRef.current.scrollTop = outputRef.current.scrollHeight;
        }
      });
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    executeCommand(inputValue);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowUp" && history.length > 0) {
      event.preventDefault();
      const nextCursor = Math.min(historyCursor + 1, history.length - 1);
      setHistoryCursor(nextCursor);
      setInputValue(history[nextCursor] || "");
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (historyCursor <= 0) {
        setHistoryCursor(-1);
        setInputValue("");
      } else {
        const nextCursor = historyCursor - 1;
        setHistoryCursor(nextCursor);
        setInputValue(history[nextCursor] || "");
      }
    }
  };

  const toneClass = (tone: LineTone | undefined) => {
    switch (tone) {
      case "cyan":
        return "text-[#00E5FF]";
      case "violet":
        return "text-[#A78BFA]";
      case "emerald":
        return "text-[#10B981]";
      case "error":
        return "text-rose-400";
      case "muted":
        return "text-slate-400";
      default:
        return "text-slate-200";
    }
  };

  const displayName = facts?.fullName || "MUJA//OS";
  const displayHeadline = facts?.headlineTitle || "control-plane offline";
  const topLanguage = facts?.topLanguages[0]?.language || null;

  return (
    <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-14 sm:pb-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left column: live identity & control-plane telemetry */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full border border-[#00E5FF]/30 bg-[#0B1120]/80 backdrop-blur-sm font-mono text-[11px] tracking-wider text-[#00E5FF]">
            <span
              className={`w-2 h-2 rounded-full ${
                content
                  ? "bg-[#10B981] shadow-[0_0_8px_#10B981]"
                  : "bg-amber-400 shadow-[0_0_8px_#F59E0B]"
              }`}
            />
            <span>
              {content ? "MUJA//OS // CONTROL PLANE ONLINE" : "MUJA//OS // SNAPSHOT DEGRADED"}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <div className="absolute -inset-0.5 rounded-full bg-gradient-to-tr from-[#00E5FF] via-[#8B5CF6] to-[#10B981] opacity-75 blur-[2px]" />
              <img
                src={avatarSrc}
                alt={displayName}
                width={76}
                height={76}
                className="relative w-16 h-16 sm:w-[76px] sm:h-[76px] rounded-full object-cover border border-[#070B14] bg-[#0B1120]"
              />
            </div>
            <div>
              <h1 className="font-serif text-3xl sm:text-5xl font-semibold tracking-tight text-slate-50 leading-[1.08]">
                {displayName}
              </h1>
              <p className="mt-1.5 font-mono text-xs sm:text-sm text-[#00E5FF] tracking-wide">
                {displayHeadline}
              </p>
            </div>
          </div>

          {summaryText && (
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              {summaryText}
            </p>
          )}

          {/* Telemetry strip sourced strictly from YARBA + GitHub */}
          <div className="grid grid-cols-3 gap-3 max-w-md pt-1">
            <div className="rounded-lg border border-slate-800/90 bg-[#0B1120]/75 backdrop-blur-sm px-3 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Uptime
              </div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-[#10B981]">
                {facts?.yearsOfExperience ? `${facts.yearsOfExperience} yr` : "—"}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800/90 bg-[#0B1120]/75 backdrop-blur-sm px-3 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Roles
              </div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-[#00E5FF]">
                {facts ? `${facts.roleCount}` : "—"}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800/90 bg-[#0B1120]/75 backdrop-blur-sm px-3 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Public Repos
              </div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-[#A78BFA]">
                {ownRepos.length}
              </div>
            </div>
          </div>

          {topLanguage && (
            <p className="font-mono text-[11px] text-slate-400">
              Primary repo language: <span className="text-slate-200">{topLanguage}</span>
              {facts?.companyCount ? ` · ${facts.companyCount} companies indexed` : ""}
            </p>
          )}

          {/* Primary actions */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={dispatchCallEvent}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#00E5FF] text-[#070B14] font-mono text-xs font-semibold tracking-wide hover:bg-[#38EDFF] transition-colors shadow-[0_0_20px_rgba(0,229,255,0.22)] cursor-pointer"
            >
              <span>INIT_CALL</span>
            </button>
            <a
              href="/system"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#8B5CF6]/60 bg-[#8B5CF6]/15 text-slate-100 font-mono text-xs font-semibold tracking-wide hover:bg-[#8B5CF6]/25 transition-colors"
            >
              <span>TRACE_SYSTEM</span>
            </a>
            {githubUrl && (
              <a
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700/80 bg-[#0B1120]/80 text-slate-200 font-mono text-xs hover:border-[#00E5FF]/50 hover:text-[#00E5FF] transition-colors"
              >
                GitHub
              </a>
            )}
            {linkedinUrl && (
              <a
                href={linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700/80 bg-[#0B1120]/80 text-slate-200 font-mono text-xs hover:border-[#00E5FF]/50 hover:text-[#00E5FF] transition-colors"
              >
                LinkedIn
              </a>
            )}
          </div>
        </div>

        {/* Right column: interactive control-plane CLI */}
        <div className="lg:col-span-6">
          <div className="rounded-xl border border-[#00E5FF]/25 bg-[#0B1120]/85 backdrop-blur-md shadow-[0_20px_60px_rgba(0,0,0,0.6),0_0_0_1px_rgba(139,92,246,0.12)] overflow-hidden">
            {/* Terminal window chrome */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800/90 bg-[#070B14]/80">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]/80" />
                <span className="ml-2 font-mono text-[11px] text-slate-400">{PROMPT}:~</span>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#00E5FF]/80">
                {"control-plane // tty0"}
              </span>
            </div>

            {/* Output log */}
            <div
              ref={outputRef}
              aria-live="polite"
              className="h-60 sm:h-64 overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed space-y-3 scifi-scrollbar"
            >
              {entries.length === 0 ? (
                <p className="text-slate-500">
                  Buffer cleared. Type <span className="text-[#00E5FF]">help</span> to inspect
                  available commands.
                </p>
              ) : (
                entries.map((entry) => (
                  <div key={entry.id} className="space-y-1">
                    <div className="flex items-center gap-2 text-slate-400">
                      <span className="text-[#10B981]">{PROMPT}$</span>
                      <span className="text-slate-100">{entry.command}</span>
                    </div>
                    <div className="pl-4 space-y-0.5 whitespace-pre-wrap">
                      {entry.lines.map((line) => {
                        if (!line.href) {
                          return (
                            <div key={line.id} className={toneClass(line.tone)}>
                              {line.text}
                            </div>
                          );
                        }
                        const isExternal = safeHttpUrl(line.href) !== null;
                        return (
                          <div key={line.id}>
                            <a
                              href={line.href}
                              target={isExternal ? "_blank" : undefined}
                              rel={isExternal ? "noopener noreferrer" : undefined}
                              className={`${toneClass(line.tone)} underline decoration-current/40 underline-offset-2 hover:decoration-current`}
                            >
                              {line.text}
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Quick-action command chips */}
            <div className="px-4 py-2 border-t border-slate-800/80 bg-[#070B14]/60 flex flex-wrap gap-1.5">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => {
                    executeCommand(cmd);
                    inputRef.current?.focus();
                  }}
                  className="px-2 py-0.5 rounded border border-slate-700/80 bg-[#0B1120] font-mono text-[11px] text-slate-300 hover:border-[#00E5FF]/60 hover:text-[#00E5FF] transition-colors cursor-pointer"
                >
                  {cmd}
                </button>
              ))}
            </div>

            {/* Interactive CLI prompt */}
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 px-4 py-2.5 border-t border-slate-800/90 bg-[#070B14]/90"
            >
              <label htmlFor="terminal-hero-input" className="sr-only">
                Interactive terminal command
              </label>
              <span className="font-mono text-xs text-[#10B981] select-none shrink-0">
                {PROMPT}$
              </span>
              <input
                ref={inputRef}
                id="terminal-hero-input"
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="help | git log | repos | trace | call"
                autoComplete="off"
                spellCheck={false}
                className="flex-1 min-w-0 bg-transparent font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded bg-[#00E5FF]/15 border border-[#00E5FF]/40 font-mono text-[11px] text-[#00E5FF] hover:bg-[#00E5FF]/25 transition-colors cursor-pointer"
              >
                RUN
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
