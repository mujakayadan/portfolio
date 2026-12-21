import { useEffect, useState } from "react";
import { getProjectAsset } from "../../data/projectAssets";
import { safeHttpUrl } from "../../lib/portfolioFacts";
import { trackActivity } from "../../services/activityLogger";
import type { GithubRepo } from "../../types/github";
import type { YarbaProject } from "../../types/yarba";
import type { Tour } from "../chat/types";
import { PointList } from "../PointList";
import { ProjectLab } from "../ProjectLab";

interface ProjectsSectionProps {
  projects: YarbaProject[];
  repos: GithubRepo[];
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function formatPushDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().slice(0, 10);
}

export const highlights = [
  { pattern: /scan-to-bim/i, title: "Scan-to-BIM", image: "scan", domain: "Computer vision" },
  { pattern: /yarba/i, title: "YARBA", image: "career", domain: "AI platform" },
  { pattern: /llm chess/i, title: "LLM Chess", image: "chess", domain: "Model evaluation" },
] as const;

export function Project({ project }: { project: YarbaProject }) {
  const href = safeHttpUrl(project.link);
  return (
    <>
      <PointList points={project.bullet_points} />
      <button
        className="ask-context"
        type="button"
        onClick={() =>
          window.dispatchEvent(
            new CustomEvent("muja:call", {
              detail: {
                question: `What problem did Muja solve with ${project.name}, and how did he build it?`,
              },
            }),
          )
        }
      >
        Ask about this project ↗
      </button>
      {href && (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            trackActivity({
              site: "portfolio",
              event: "project_click",
              target: slugify(project.name),
              metadata: { name: project.name },
            })
          }
        >
          Open project ↗
        </a>
      )}
    </>
  );
}

export const ProjectsSection = ({ projects, repos }: ProjectsSectionProps) => {
  const [topic, setTopic] = useState<Tour | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [all, setAll] = useState(true);
  const [query, setQuery] = useState("");
  useEffect(() => {
    const reveal = () => {
      const match = /^#project-(\d+)$/.exec(location.hash);
      if (!match || !projects[Number(match[1])]) return;
      setTopic(null);
      setAll(true);
      setExpanded(true);
      setQuery("");
      const id = match[0].slice(1);
      requestAnimationFrame(() => {
        const row = document.getElementById(id);
        if (row instanceof HTMLDetailsElement && location.hash === `#${id}`) {
          row.open = true;
          row.scrollIntoView?.({ behavior: "instant" });
        }
      });
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [projects]);
  const selected = highlights.flatMap((h) =>
    projects.filter((p) => h.pattern.test(p.name)).slice(0, 1),
  );
  const search = query.trim().toLowerCase();
  const results = !search
    ? projects
    : projects.filter((p) => [p.name, ...p.bullet_points].join(" ").toLowerCase().includes(search));
  const safeRepos = repos
    .map((repo) => {
      const safeUrl = safeHttpUrl(repo.html_url);
      return safeUrl ? { repo, safeUrl } : null;
    })
    .filter((entry): entry is { repo: GithubRepo; safeUrl: string } => entry !== null);

  if (projects.length === 0 && safeRepos.length === 0) return null;

  return (
    <div>
      {projects.length > 0 && (
        <>
          <div className="section-head">
            <h2>{all ? "Projects" : "Interactive demos"}</h2>
            {selected.length > 0 && (
              <button
                type="button"
                aria-pressed={!all}
                onClick={() => {
                  setTopic(null);
                  setAll(!all);
                  setQuery("");
                }}
              >
                {all ? "Try the demos →" : `All projects (${projects.length}) →`}
              </button>
            )}
          </div>
          {all ? (
            <div className="work-index">
              <input
                type="search"
                aria-label="Search projects"
                placeholder="Search by project or technology"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {results.length === 0 && <p role="status">No projects match this search.</p>}
              {(search || expanded ? results : results.slice(0, 6)).map((project) => (
                <details id={`project-${projects.indexOf(project)}`} key={project.name}>
                  <summary>{project.name}</summary>
                  {highlights.map((h) =>
                    h.pattern.test(project.name) ? (
                      <button
                        type="button"
                        key={h.image}
                        className="try-demo"
                        onClick={() => {
                          setAll(false);
                          setTopic(h.image);
                          document.getElementById("projects")?.scrollIntoView();
                        }}
                      >
                        Try {h.title} demo ↗
                      </button>
                    ) : null,
                  )}
                  <Project project={project} />
                </details>
              ))}
              {!search && results.length > 6 && (
                <button
                  type="button"
                  className="show-more"
                  aria-expanded={expanded}
                  onClick={() => setExpanded(!expanded)}
                >
                  {expanded ? "Show fewer projects ↑" : `Browse all ${results.length} projects ↓`}
                </button>
              )}
            </div>
          ) : (
            <div className="work-grid">
              {[...selected].map((project) => {
                const highlight = highlights.find((h) => h.pattern.test(project.name));
                const asset = getProjectAsset(project.name);
                return (
                  <div key={project.name}>
                    <details>
                      <summary>
                        <img
                          src={highlight ? `/projects/${highlight.image}.svg` : asset.src}
                          alt=""
                          width="600"
                          height="330"
                        />
                        <small>{highlight?.domain || project.date}</small>
                        <strong>{highlight?.title || project.name}</strong>
                      </summary>
                      <Project project={project} />
                    </details>
                    {highlight && (
                      <button
                        className="try-demo"
                        type="button"
                        aria-expanded={topic === highlight.image}
                        onClick={() => setTopic(topic === highlight.image ? null : highlight.image)}
                      >
                        {topic === highlight.image ? "Close" : "Try"} {highlight.title} demo{" "}
                        {topic === highlight.image ? "−" : "↗"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {topic && (
            <ProjectLab
              key={topic}
              topic={topic}
              projects={projects}
              close={() => setTopic(null)}
            />
          )}
        </>
      )}
      {safeRepos.length > 0 && (
        <details id="live-repos">
          <summary>Recent GitHub repositories ({Math.min(9, safeRepos.length)})</summary>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {safeRepos.slice(0, 9).map(({ repo, safeUrl }) => (
              <a
                key={safeUrl}
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackActivity({
                    site: "portfolio",
                    event: "repo_click",
                    target: repo.name,
                    metadata: { url: safeUrl },
                  })
                }
                className="group scifi-panel rounded-xl p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 hover:border-[#8B5CF6]/45"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-100 group-hover:text-[#00E5FF] transition-colors break-words">
                      {repo.name}
                    </span>
                    <span className="font-mono text-[11px] text-amber-300 shrink-0">
                      <span aria-hidden="true">★ </span>
                      {repo.stargazers_count}
                      <span className="sr-only"> stars</span>
                    </span>
                  </div>
                  {repo.description && (
                    <p className="text-xs sm:text-sm text-slate-400 leading-relaxed line-clamp-2">
                      {repo.description}
                    </p>
                  )}
                </div>

                <div className="space-y-2.5">
                  {repo.topics.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {repo.topics.slice(0, 3).map((topic) => (
                        <span
                          key={topic}
                          className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#070B14] border border-slate-800 text-slate-400"
                        >
                          {topic}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-slate-400 pt-2 border-t border-slate-800/60">
                    <span>{repo.language ? repo.language : "multi"}</span>
                    <span>push {formatPushDate(repo.pushed_at)}</span>
                  </div>
                </div>
              </a>
            ))}
          </div>
        </details>
      )}
    </div>
  );
};
