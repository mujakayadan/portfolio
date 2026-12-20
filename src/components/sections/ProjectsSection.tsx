import { useRef } from "react";
import { getProjectAsset } from "../../data/projectAssets";
import { safeHttpUrl } from "../../lib/portfolioFacts";
import { trackActivity } from "../../services/activityLogger";
import type { GithubRepo } from "../../types/github";
import type { YarbaProject } from "../../types/yarba";
import { useIsActiveViewport, usePrefersReducedMotion } from "./motion";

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

export const ProjectsSection = ({ projects, repos }: ProjectsSectionProps) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const isActive = useIsActiveViewport(sectionRef);

  const safeRepos = repos
    .map((repo) => {
      const safeUrl = safeHttpUrl(repo.html_url);
      return safeUrl ? { repo, safeUrl } : null;
    })
    .filter((entry): entry is { repo: GithubRepo; safeUrl: string } => entry !== null);

  if (projects.length === 0 && safeRepos.length === 0) return null;

  const shouldPulse = !reducedMotion && isActive;

  return (
    <div ref={sectionRef} className="space-y-10">
      {projects.length > 0 && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#00E5FF]">
                {"service.registry // live units"}
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-50 mt-1.5">
                Projects
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Registered systems with architectural schematics and live health telemetry.
              </p>
            </div>
            <span className="font-mono text-xs text-[#10B981] inline-flex items-center gap-2 border border-[#10B981]/30 bg-[#10B981]/5 px-3 py-1 rounded-full">
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full bg-[#10B981] ${shouldPulse ? "animate-pulse" : ""}`}
              />
              {projects.length} registered
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {projects.map((project) => {
              const asset = getProjectAsset(project.name);
              const projectHref = safeHttpUrl(project.link);
              return (
                <article
                  key={`${project.name}-${project.date}`}
                  className="group scifi-panel rounded-xl overflow-hidden flex flex-col justify-between transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_40px_rgba(0,229,255,0.08)]"
                >
                  <div>
                    <div className="relative aspect-[16/9] overflow-hidden border-b border-slate-800/80 bg-[#070B14]">
                      <img
                        src={asset.src}
                        alt={asset.alt}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border bg-[#070B14]/90 backdrop-blur-sm font-mono text-[10px] tracking-wider uppercase"
                          style={{
                            borderColor: `${asset.accent}66`,
                            color: asset.accent,
                          }}
                        >
                          <span
                            aria-hidden="true"
                            className={`w-1.5 h-1.5 rounded-full ${shouldPulse ? "animate-pulse" : ""}`}
                            style={{ backgroundColor: asset.accent }}
                          />
                          {asset.codeTag}
                        </span>
                      </div>
                      <div className="absolute top-3 right-3 flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#070B14]/88 border border-[#10B981]/35 font-mono text-[10px] text-[#10B981]">
                          <span
                            aria-hidden="true"
                            className="w-1.5 h-1.5 rounded-full bg-[#10B981]"
                          />
                          UP
                        </span>
                        {project.date && (
                          <span className="px-2 py-0.5 rounded bg-[#070B14]/88 border border-slate-800 font-mono text-[10px] text-slate-300">
                            {project.date}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-6">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-serif text-xl font-semibold text-slate-50 group-hover:text-[#00E5FF] transition-colors">
                          {project.name}
                        </h3>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                          200 OK
                        </span>
                      </div>
                      {project.bullet_points.length > 0 && (
                        <ul className="mt-3 space-y-1.5 text-sm text-slate-300 leading-relaxed list-disc pl-5 marker:text-slate-500">
                          {project.bullet_points.map((point) => (
                            <li key={point}>{point}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {projectHref && (
                    <div className="px-6 pb-5 pt-3 border-t border-slate-800/70">
                      <a
                        href={projectHref}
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
                        className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#00E5FF] hover:text-[#38EDFF] transition-colors"
                      >
                        Inspect service ↗
                      </a>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}

      {safeRepos.length > 0 && (
        <div id="live-repos" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-800/80 pb-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#8B5CF6]">
                {"github.api // live repos"}
              </p>
              <h3 className="font-serif text-xl sm:text-2xl font-semibold text-slate-50 mt-1">
                Live Repos
              </h3>
            </div>
            <span className="font-mono text-xs text-slate-400">
              {safeRepos.length} public source repos
            </span>
          </div>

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
        </div>
      )}
    </div>
  );
};
