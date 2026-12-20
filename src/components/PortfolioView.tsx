import { type ReactNode, useEffect, useMemo, useState } from "react";
import { getDetailPath, getEntryTitle } from "../data/publications";
import { derivePortfolioFacts } from "../lib/portfolioFacts";
import { trackActivity } from "../services/activityLogger";
import { fetchPortfolioContent } from "../services/yarbaApi";
import type { PublicationEntry } from "../types/content";
import type { GithubRepo } from "../types/github";
import type { YarbaPortfolioContent } from "../types/yarba";
import { ArcadeSection } from "./ArcadeSection";
import { AgentSwarm, BootReveal, PacketDivider, TraceRail } from "./fx";
import { ScifiCanvas } from "./ScifiCanvas";
import {
  AwardsSection,
  ContactSection,
  EducationSection,
  ExperienceSection,
  ProjectsSection,
  SkillsSection,
} from "./sections";
import { TerminalHero } from "./TerminalHero";

export interface PortfolioViewProps {
  initialData: YarbaPortfolioContent | null;
  featuredPapers: PublicationEntry[];
  repos: GithubRepo[];
}

interface TelemetryStat {
  label: string;
  value: string;
  accent: string;
}

interface FlowNode {
  id: string;
  label: string;
  service: string;
  content: ReactNode;
}

export const PortfolioView = ({ initialData, featuredPapers, repos }: PortfolioViewProps) => {
  const [content, setContent] = useState<YarbaPortfolioContent | null>(initialData);

  useEffect(() => {
    const controller = new AbortController();
    void fetchPortfolioContent(controller.signal).then((live) => {
      if (live) setContent(live);
    });
    return () => controller.abort();
  }, []);

  const facts = content ? derivePortfolioFacts(content, repos) : null;
  const experiences = content ? content.work_experience : [];
  const projects = content ? content.projects : [];
  const education = content ? content.education : [];
  const awards = content ? content.awards : [];
  const skills = content ? content.skills : [];

  const projectNames = projects.map((project) => project.name);

  // Hero telemetry stats come strictly from derivePortfolioFacts (no paper counts, no hard-coded facts).
  const heroStats: TelemetryStat[] = [];
  if (facts) {
    if (facts.yearsOfExperience) {
      heroStats.push({
        label: "experience",
        value: `${facts.yearsOfExperience} yrs`,
        accent: "text-[#00E5FF]",
      });
    }
    if (facts.roleCount > 0 || facts.companyCount > 0) {
      heroStats.push({
        label: "roles / orgs",
        value: `${facts.roleCount} / ${facts.companyCount}`,
        accent: "text-[#10B981]",
      });
    }
    if (facts.repoCount > 0) {
      heroStats.push({
        label: "public repos",
        value: String(facts.repoCount),
        accent: "text-[#A78BFA]",
      });
    }
    if (facts.topLanguages.length > 0) {
      heroStats.push({
        label: "languages",
        value: facts.topLanguages
          .slice(0, 2)
          .map((item) => item.language)
          .join(" · "),
        accent: "text-amber-300",
      });
    } else if (facts.topSkills.length > 0) {
      heroStats.push({
        label: "core stack",
        value: facts.topSkills.slice(0, 2).join(" · "),
        accent: "text-amber-300",
      });
    }
  }

  const flowNodes: FlowNode[] = [];

  if (featuredPapers.length > 0) {
    flowNodes.push({
      id: "research",
      label: "research",
      service: "research-index",
      content: (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#00E5FF]">
                {"archive.editorial // research"}
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-50 mt-1.5">
                Selected Papers
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Editorial reading room for empirical benchmarks, formalizations, and technical
                notes.
              </p>
            </div>
            <a
              href="/papers"
              onClick={() =>
                trackActivity({ site: "portfolio", event: "blog_cta_click", target: "/papers" })
              }
              className="inline-flex items-center gap-1.5 font-mono text-xs text-[#00E5FF] hover:text-[#38EDFF] border border-[#00E5FF]/30 bg-[#00E5FF]/5 px-3 py-1.5 rounded-lg transition-colors"
            >
              Read archive →
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {featuredPapers.slice(0, 4).map((paper) => (
              <a
                key={paper.slug}
                href={getDetailPath(paper)}
                className="group block scifi-panel rounded-xl p-5 transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_36px_rgba(0,229,255,0.08)]"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-slate-400 mb-2.5">
                  <span className="text-[#10B981]">{paper.date}</span>
                  {paper.doi && (
                    <span className="px-2 py-0.5 rounded bg-[#070B14] border border-slate-800 text-slate-300 truncate max-w-[65%]">
                      DOI {paper.doi}
                    </span>
                  )}
                </div>
                <h3 className="font-serif text-lg font-semibold text-slate-100 group-hover:text-[#00E5FF] transition-colors leading-snug line-clamp-2">
                  {getEntryTitle(paper)}
                </h3>
                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {paper.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#070B14] border border-slate-800 text-slate-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </a>
            ))}
          </div>
        </div>
      ),
    });
  }

  if (experiences.length > 0) {
    flowNodes.push({
      id: "experience",
      label: "git-log",
      service: "experience-log",
      content: <ExperienceSection experiences={experiences} />,
    });
  }

  if (projects.length > 0 || repos.length > 0) {
    flowNodes.push({
      id: "projects",
      label: "registry",
      service: "service-registry",
      content: <ProjectsSection projects={projects} repos={repos} />,
    });
  }

  flowNodes.push({
    id: "arcade",
    label: "arcade",
    service: "cs-arcade",
    content: (
      <div className="space-y-6">
        <div className="border-b border-slate-800/80 pb-4">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#A78BFA]">
            {"lab.runtime // interactive"}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-50 mt-1.5">
            Interactive CS Lab
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Live control-plane simulations and engineering benchmarks rendered directly in the
            browser.
          </p>
        </div>

        <ArcadeSection embedded content={content} />
      </div>
    ),
  });

  if (education.length > 0 || awards.length > 0) {
    flowNodes.push({
      id: "education",
      label: "epochs",
      service: "training-epochs",
      content: (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <EducationSection education={education} />
          <AwardsSection awards={awards} />
        </div>
      ),
    });
  }

  if (skills.length > 0) {
    flowNodes.push({
      id: "skills",
      label: "deps",
      service: "skill-tree",
      content: <SkillsSection skills={skills} />,
    });
  }

  flowNodes.push({
    id: "contact",
    label: "tcp",
    service: "tcp-channel",
    content: <ContactSection personal={content ? content.personal : null} />,
  });

  const hasResearch = featuredPapers.length > 0;
  const hasExperience = experiences.length > 0;
  const hasProjectsOrRepos = projects.length > 0 || repos.length > 0;
  const hasEducationOrAwards = education.length > 0 || awards.length > 0;
  const hasSkills = skills.length > 0;

  const traceSections = useMemo(() => {
    const sections = [{ id: "overview", label: "control" }];
    if (hasResearch) sections.push({ id: "research", label: "research" });
    if (hasExperience) sections.push({ id: "experience", label: "git-log" });
    if (hasProjectsOrRepos) sections.push({ id: "projects", label: "registry" });
    sections.push({ id: "arcade", label: "arcade" });
    if (hasEducationOrAwards) sections.push({ id: "education", label: "epochs" });
    if (hasSkills) sections.push({ id: "skills", label: "deps" });
    sections.push({ id: "contact", label: "tcp" });
    return sections;
  }, [hasEducationOrAwards, hasExperience, hasProjectsOrRepos, hasResearch, hasSkills]);

  return (
    <div className="relative">
      <TraceRail sections={traceSections} />
      <AgentSwarm />

      {/* Control Plane Hero — Live Topology Canvas + Terminal */}
      <section
        id="overview"
        aria-label="Control Plane"
        className="relative overflow-hidden border-b border-slate-800/80 scifi-grid-bg"
      >
        <ScifiCanvas nodes={projectNames} />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] text-slate-400">
            <span className="telemetry-badge">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF]" />
              {"MUJA//OS // CONTROL PLANE"}
            </span>
            <nav aria-label="Portfolio sections" className="hidden md:flex items-center gap-4">
              {flowNodes.map((node) => (
                <a
                  key={node.id}
                  href={`#${node.id}`}
                  className="hover:text-[#00E5FF] transition-colors"
                >
                  {node.label}
                </a>
              ))}
            </nav>
          </div>
        </div>

        <TerminalHero content={content} repos={repos} paperCount={featuredPapers.length} />

        {heroStats.length > 0 && (
          <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
            <dl
              aria-label="Live runtime telemetry"
              className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono"
            >
              {heroStats.map((stat) => (
                <div
                  key={stat.label}
                  className="scifi-panel rounded-lg px-4 py-3 flex flex-col gap-1"
                >
                  <dt className="text-[10px] uppercase tracking-[0.16em] text-slate-400">
                    {stat.label}
                  </dt>
                  <dd className={`text-sm sm:text-base font-semibold truncate ${stat.accent}`}>
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </section>

      {/* Main Service Flow */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-24">
        {flowNodes.map((node, index) => {
          const previousService = index === 0 ? "control-plane" : flowNodes[index - 1].service;
          return (
            <div key={node.id}>
              <PacketDivider from={previousService} to={node.service} />
              <BootReveal id={node.id} service={node.service}>
                {node.content}
              </BootReveal>
            </div>
          );
        })}
      </div>
    </div>
  );
};
