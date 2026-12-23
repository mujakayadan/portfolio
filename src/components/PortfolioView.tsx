import { useEffect, useRef, useState } from "react";
import { demos } from "../data/demos";
import type { Writing } from "../lib/chronology";
import { derivePortfolioFacts, safeHttpUrl } from "../lib/portfolioFacts";
import { formatPublicationDate } from "../lib/publicationDate";
import { trackActivity } from "../services/activityLogger";
import { fetchPortfolioContent } from "../services/yarbaApi";
import type { GithubFeed, GithubRepo } from "../types/github";
import type { YarbaPortfolioContent } from "../types/yarba";
import { Evidence } from "./Evidence";
import {
  AwardsSection,
  ContactSection,
  EducationSection,
  ExperienceSection,
  ProjectsSection,
  SkillsSection,
} from "./sections";
import { TerminalHero } from "./TerminalHero";
import { Timeline } from "./Timeline";
import { installVisitor } from "./visitor";

export interface PortfolioViewProps {
  initialData: YarbaPortfolioContent | null;
  featuredPapers: Writing[];
  writing?: Writing[];
  paperCount: number;
  repos: GithubRepo[];
  activity?: GithubFeed | null;
}

export function PortfolioView({
  initialData,
  activity = null,
  featuredPapers,
  writing = featuredPapers,
  paperCount,
  repos,
}: PortfolioViewProps) {
  useEffect(installVisitor, []);
  const [content, setContent] = useState(initialData);
  useEffect(() => {
    const controller = new AbortController();
    void fetchPortfolioContent(controller.signal).then((live) => {
      if (live && !controller.signal.aborted) setContent(live);
    });
    return () => controller.abort();
  }, []);
  const [sections, setSections] = useState(false);
  useEffect(() => {
    function follow() {
      const id = location.hash.slice(1);
      const legacy =
        /^(experience|job-\d+|project-\d+|projects|live-repos|education|research|sections)$/.test(
          id,
        );
      if (legacy || id === "timeline" || !id) setSections(legacy);
      if (legacy)
        requestAnimationFrame(() =>
          document
            .getElementById(id === "sections" ? "timeline" : id)
            ?.scrollIntoView?.({ behavior: "instant" }),
        );
    }
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  function changeMode(next: boolean) {
    setSections(next);
    history.replaceState(history.state, "", next ? "#sections" : "#timeline");
  }
  const facts = content ? derivePortfolioFacts(content, repos) : null;

  const projects = content?.projects ?? [];
  const hasWork = projects.length > 0 || repos.length > 0;
  const name = facts?.fullName || "Muja Kayadan";
  const split = name.lastIndexOf(" ");
  const jobs = content?.work_experience ?? [];
  const summary = content?.career_summary?.default_summary;
  const wall = useRef<(id: string) => void>(null);
  const driving = projects.findIndex((p) => /NFS Most Wanted Self-Driving/i.test(p.name));
  const tesla = jobs.findIndex(
    (j) => j.company.startsWith("Tesla") && j.responsibilities.some((r) => /distillation/i.test(r)),
  );
  return (
    <div className="studio shell-width">
      <section id="overview">
        <div className="intro">
          <p className="role">
            {facts?.headlineTitle?.replace(/^Sr\./, "Senior") || "Engineering & research"}
          </p>
          <h1>
            {split > 0 ? (
              <>
                {name.slice(0, split)} <br />
                {name.slice(split + 1)}
              </>
            ) : (
              name
            )}
            <span aria-hidden="true">.</span>
          </h1>
          <p className="bio">
            {driving >= 0 && tesla >= 0 ? (
              <>
                I built a self-driving car inside{" "}
                <button type="button" onClick={() => wall.current?.(`project-${driving}`)}>
                  Need for Speed
                </button>
                . Then I went to{" "}
                <button type="button" onClick={() => wall.current?.(`job-${tesla}`)}>
                  Tesla
                </button>
                , where I taught one neural network to train another.
              </>
            ) : (
              summary ||
              "Explore my engineering projects, research papers, and interactive experiments."
            )}
          </p>
          <div className="actions">
            <a href={content ? "#timeline" : hasWork ? "#projects" : "/papers"}>
              {content ? "Explore timeline" : hasWork ? "View projects" : "Read research"}{" "}
              <span aria-hidden="true">↓</span>
            </a>
            <button type="button" onClick={() => window.dispatchEvent(new Event("muja:terminal"))}>
              <span aria-hidden="true">&gt;_</span> Terminal
            </button>
            <button
              type="button"
              className="hero-call"
              onClick={() => window.dispatchEvent(new CustomEvent("muja:call"))}
            >
              <img
                src="/persona/studio.webp"
                width="32"
                height="32"
                className="rounded-full"
                alt=""
              />{" "}
              AI video call
            </button>
          </div>
          <button
            type="button"
            className="replay"
            onClick={() => {
              window.scrollTo(0, 0);
              window.dispatchEvent(new Event("muja:boot"));
            }}
          >
            ↻ Replay intro
          </button>
        </div>
        <Evidence
          ref={wall}
          content={content}
          initialRepos={repos}
          initialFeed={activity}
          writing={writing}
        />
      </section>
      <TerminalHero content={content} repos={repos} paperCount={paperCount} />
      {content && (
        <section id="timeline">
          <div className="section-head">
            <h2>Career archive</h2>
            <div className="modes">
              <button type="button" aria-pressed={!sections} onClick={() => changeMode(false)}>
                Timeline
              </button>
              <button type="button" aria-pressed={sections} onClick={() => changeMode(true)}>
                Sections
              </button>
            </div>
          </div>
          {!sections && (
            <>
              <Timeline data={content} writing={writing} />
              <div className="timeline-end">
                <a href="#timeline">Back to timeline ↑</a>
                <a href="/papers">Read archive ↗</a>
              </div>
              {repos.length > 0 && <ProjectsSection projects={[]} repos={repos} />}
            </>
          )}
        </section>
      )}
      {(!content || sections) && (
        <>
          {jobs.length > 0 && (
            <section id="experience">
              <ExperienceSection experiences={jobs} />
            </section>
          )}
          {hasWork && (
            <section id="projects">
              <ProjectsSection projects={projects} repos={repos} />
            </section>
          )}
          {featuredPapers.length > 0 && (
            <section id="research">
              <div className="section-head">
                <h2>Research</h2>
                <a
                  href="/papers"
                  onClick={() =>
                    trackActivity({ site: "portfolio", event: "blog_cta_click", target: "/papers" })
                  }
                >
                  Read archive ↗
                </a>
              </div>
              {content?.publications.map((p) => (
                <a key={p.name} className="paper-line" href={safeHttpUrl(p.link) ?? "/papers"}>
                  <time>{p.publisher}</time>
                  {p.name}
                  <span>↗</span>
                </a>
              ))}
              {featuredPapers.map((paper) => (
                <a className="paper-line" key={paper.href} href={paper.href}>
                  <time>{formatPublicationDate(paper.date)}</time>
                  {paper.title}
                  <span>↗</span>
                </a>
              ))}
            </section>
          )}
          {content && (content.education.length > 0 || content.awards.length > 0) && (
            <section id="education" className="grid lg:grid-cols-2 gap-8">
              <EducationSection education={content.education} />
              <AwardsSection awards={content.awards} />
            </section>
          )}
        </>
      )}
      {content && content.skills.length > 0 && (
        <section id="skills">
          <SkillsSection skills={content.skills} />
        </section>
      )}
      <section aria-label="Video walkthroughs" className="my-6">
        <div className="section-head">
          <h2>Video walkthroughs</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {demos.map((demo) => (
            <div key={demo.repo} className="rounded-xl border border-slate-700 p-4">
              <strong>{demo.name}</strong>
              <p className="my-2 text-sm text-slate-300">{demo.topic}</p>
              <a className="text-cyan-300" href={`https://github.com/mujakayadan/${demo.repo}`}>
                Source code
              </a>
              {" · "}
              <a className="text-cyan-300" href={`https://www.youtube.com/watch?v=${demo.video}`}>
                Watch on YouTube
              </a>
              <details className="mt-3">
                <summary className="cursor-pointer">Play here</summary>
                <iframe
                  className="mt-3 aspect-video w-full"
                  title={demo.topic}
                  loading="lazy"
                  src={`https://www.youtube-nocookie.com/embed/${demo.video}`}
                  allowFullScreen
                />
              </details>
            </div>
          ))}
        </div>
      </section>
      <section id="contact">
        <ContactSection personal={content?.personal ?? null} />
      </section>
    </div>
  );
}
