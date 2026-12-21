import { useEffect, useRef, useState } from "react";
import { derivePortfolioFacts, safeHttpUrl } from "../lib/portfolioFacts";
import { trackActivity } from "../services/activityLogger";
import { fetchPortfolioContent } from "../services/yarbaApi";
import type { GithubRepo } from "../types/github";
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

export interface PortfolioViewProps {
  initialData: YarbaPortfolioContent | null;
  featuredPapers: { title: string; date: string; href: string }[];
  paperCount: number;
  repos: GithubRepo[];
}

export function PortfolioView({
  initialData,
  featuredPapers,
  paperCount,
  repos,
}: PortfolioViewProps) {
  const [content, setContent] = useState(initialData);
  const terminal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    void fetchPortfolioContent(controller.signal).then((live) => {
      if (live && !controller.signal.aborted) setContent(live);
    });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    const close = () => terminal.current?.close();
    window.addEventListener("muja:call", close);
    return () => window.removeEventListener("muja:call", close);
  }, []);
  const facts = content ? derivePortfolioFacts(content, repos) : null;

  const projects = content?.projects ?? [];
  const hasWork = projects.length > 0 || repos.length > 0;
  const name = facts?.fullName || "Muja Kayadan";
  const split = name.lastIndexOf(" ");
  const jobs = content?.work_experience ?? [];
  const summary = content?.career_summary?.default_summary;
  const bio =
    summary?.includes("production LLM systems") &&
    jobs.some((job) => job.company.startsWith("Tesla")) &&
    jobs.some((job) => job.company === "Athene")
      ? "I build perception models, retrieval systems and the software around them. At Tesla, I trained a 3D detector using labels from a second model. At Athene, I benchmark predictions against business rules over time."
      : summary;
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
            {bio ||
              "Explore my engineering projects, research papers, and interactive experiments."}
          </p>
          <div className="actions">
            <a href={hasWork ? "#projects" : "/papers"}>
              {hasWork ? "View projects" : "Read research"} <span aria-hidden="true">↓</span>
            </a>
            <button
              type="button"
              onClick={() => {
                terminal.current?.showModal();
                terminal.current?.querySelector("input")?.focus();
              }}
            >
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
        <Evidence jobs={jobs} projects={projects.length} papers={paperCount} />
      </section>
      <dialog aria-label="Portfolio terminal" ref={terminal}>
        <form method="dialog">
          <button type="submit">Close ×</button>
        </form>
        <TerminalHero
          key={content ? "loaded" : "empty"}
          content={content}
          repos={repos}
          paperCount={paperCount}
        />
      </dialog>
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
              <time>{paper.date}</time>
              {paper.title}
              <span>↗</span>
            </a>
          ))}
        </section>
      )}
      {content && (
        <>
          {(content.education.length > 0 || content.awards.length > 0) && (
            <section id="education" className="grid lg:grid-cols-2 gap-8">
              <EducationSection education={content.education} />
              <AwardsSection awards={content.awards} />
            </section>
          )}
          {content.skills.length > 0 && (
            <section id="skills">
              <SkillsSection skills={content.skills} />
            </section>
          )}
        </>
      )}
      <section id="contact">
        <ContactSection personal={content?.personal ?? null} />
      </section>
    </div>
  );
}
