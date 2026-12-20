import { type FormEvent, useEffect, useState } from "react";
import { getProjectAsset } from "../data/projectAssets";
import { getDetailPath, getEntryTitle } from "../data/publications";
import { trackActivity } from "../services/activityLogger";
import { fetchPortfolioContent } from "../services/yarbaApi";
import type { PublicationEntry } from "../types/content";
import type { YarbaPortfolioContent } from "../types/yarba";
import { ArcadeSection } from "./ArcadeSection";
import { ScifiCanvas, type ScifiVisualMode } from "./ScifiCanvas";
import { TerminalHero } from "./TerminalHero";

interface PortfolioViewProps {
  initialData: YarbaPortfolioContent | null;
  featuredPapers: PublicationEntry[];
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function formatCategoryLabel(raw: string): string {
  return raw.replace(/[_-]+/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export const PortfolioView = ({ initialData, featuredPapers }: PortfolioViewProps) => {
  const [content, setContent] = useState<YarbaPortfolioContent | null>(initialData);
  const [visualMode, setVisualMode] = useState<ScifiVisualMode>("auto");
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [formNotice, setFormNotice] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetchPortfolioContent(controller.signal).then((live) => {
      if (live) setContent(live);
    });
    return () => controller.abort();
  }, []);

  const personal = content?.personal;
  const fullName = personal?.full_name?.trim() || "Muja Kayadan";
  const jobTitles = content?.career_summary?.job_titles ?? [];
  const headline =
    jobTitles.length > 0
      ? jobTitles.join(" · ")
      : content?.career_summary?.default_job_title || "Software & Machine Learning Engineer";
  const summary =
    content?.career_summary?.default_summary?.trim() ||
    "Designing production machine learning systems, computer vision pipelines, and empirical research across genomics, physics, and edge AI.";
  const avatarSrc = personal?.profile_picture_url?.trim() || "/logo.webp";
  const email = personal?.email?.trim() || "mujakayadan@outlook.com";
  const github = personal?.github?.trim() || "https://github.com/mujakayadan";
  const linkedin = personal?.linkedin?.trim() || "https://www.linkedin.com/in/muja-kayadan/";
  const phone = personal?.phone?.trim() || null;

  const experiences = content?.work_experience ?? [];
  const projects = content?.projects ?? [];
  const education = content?.education ?? [];
  const awards = content?.awards ?? [];
  const skills = content?.skills ?? [];

  const handleContactSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setFormNotice("Please fill in your name, email, and message.");
      return;
    }
    const subject = encodeURIComponent(`Portfolio inquiry from ${form.name.trim()}`);
    const body = encodeURIComponent(
      `Name: ${form.name.trim()}\nEmail: ${form.email.trim()}\n\n${form.message.trim()}`,
    );
    window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
    trackActivity({ site: "portfolio", event: "contact_submit" });
    setForm({ name: "", email: "", message: "" });
    setFormNotice("Opening your email client to finish sending.");
  };

  return (
    <div className="relative">
      {/* 01 // SYSTEM PROFILE — Full-bleed Sci-Fi Canvas + Interactive Terminal Hero */}
      <section
        id="overview"
        aria-label="01 // System Profile"
        className="relative overflow-hidden border-b border-slate-800/80 scifi-grid-bg"
      >
        <ScifiCanvas variant="hero" mode={visualMode} />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] text-slate-400">
            <span className="telemetry-badge">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF]" />
              {"01 // SYSTEM PROFILE"}
            </span>
            <nav aria-label="Portfolio sections" className="hidden md:flex items-center gap-4">
              {featuredPapers.length > 0 && (
                <a href="#research" className="hover:text-[#00E5FF] transition-colors">
                  02.research
                </a>
              )}
              {experiences.length > 0 && (
                <a href="#experience" className="hover:text-[#00E5FF] transition-colors">
                  03.telemetry
                </a>
              )}
              {projects.length > 0 && (
                <a href="#projects" className="hover:text-[#00E5FF] transition-colors">
                  04.systems
                </a>
              )}
              <a href="#arcade" className="hover:text-[#A78BFA] transition-colors">
                05.cs-lab
              </a>
              {(education.length > 0 || awards.length > 0) && (
                <a href="#education" className="hover:text-[#10B981] transition-colors">
                  06.academic
                </a>
              )}
              <a href="#contact" className="hover:text-[#00E5FF] transition-colors">
                07.channel
              </a>
            </nav>
          </div>
        </div>

        <TerminalHero
          fullName={fullName}
          headline={headline}
          summary={summary}
          github={github}
          linkedin={linkedin}
          paperCount={featuredPapers.length}
          avatarSrc={avatarSrc}
          onVisualModeChange={setVisualMode}
        />
      </section>

      {/* Main Content Sections */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-24 space-y-24">
        {/* 02 // SELECTED RESEARCH */}
        {featuredPapers.length > 0 && (
          <section id="research" aria-label="Featured Research" className="scroll-mt-24 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#00E5FF]">
                  {"02 // SELECTED RESEARCH"}
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-50 mt-1.5">
                  Selected Papers
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Peer-reviewed publications, Lean 4 formalizations, and reproducible empirical
                  benchmarks.
                </p>
              </div>
              <a
                href="/papers"
                onClick={() =>
                  trackActivity({ site: "portfolio", event: "blog_cta_click", target: "/papers" })
                }
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#00E5FF] hover:text-[#38EDFF] border border-[#00E5FF]/30 bg-[#00E5FF]/5 px-3 py-1.5 rounded-lg transition-colors"
              >
                All {featuredPapers.length}+ publications →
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
          </section>
        )}

        {/* 03 // PRODUCTION TELEMETRY */}
        {experiences.length > 0 && (
          <section id="experience" className="scroll-mt-24 space-y-6">
            <div className="border-b border-slate-800/80 pb-4">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#00E5FF]">
                {"03 // PRODUCTION TELEMETRY"}
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-50 mt-1.5">
                Work Experience
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Production ML models, perception stacks, and low-latency software shipped to real
                hardware.
              </p>
            </div>

            <div className="relative space-y-5 pl-6 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-gradient-to-b before:from-[#00E5FF]/60 before:via-[#8B5CF6]/40 before:to-transparent">
              {experiences.map((exp) => (
                <article
                  key={`${exp.company}-${exp.job_title}-${exp.time}`}
                  className="relative scifi-panel rounded-xl p-6 transition-colors"
                >
                  <span
                    aria-hidden="true"
                    className="absolute -left-[22px] top-7 w-2.5 h-2.5 rounded-full bg-[#00E5FF] ring-4 ring-[#070B14] shadow-[0_0_10px_#00E5FF]"
                  />
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <div>
                      <h3 className="font-serif text-xl font-semibold text-slate-50">
                        {exp.job_title}
                      </h3>
                      <p className="text-sm font-medium text-slate-300 mt-0.5">
                        {exp.company}
                        {exp.location ? ` · ${exp.location}` : ""}
                      </p>
                    </div>
                    <span className="font-mono text-xs px-2.5 py-1 rounded-md border border-slate-800 bg-[#070B14]/90 text-[#00E5FF]">
                      {exp.time}
                    </span>
                  </div>
                  {exp.responsibilities.length > 0 && (
                    <ul className="mt-4 space-y-2 text-sm text-slate-300 leading-relaxed list-disc pl-5 marker:text-[#00E5FF]">
                      {exp.responsibilities.map((point) => (
                        <li key={point}>{point}</li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {/* 04 // ENGINEERED SYSTEMS */}
        {projects.length > 0 && (
          <section id="projects" className="scroll-mt-24 space-y-6">
            <div className="border-b border-slate-800/80 pb-4">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#00E5FF]">
                {"04 // ENGINEERED SYSTEMS"}
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-50 mt-1.5">
                Projects
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Custom system schematics spanning distributed AI pipelines, genomic transformers,
                edge CV, and RF hardware.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {projects.map((project) => {
                const asset = getProjectAsset(project.name);
                return (
                  <article
                    key={`${project.name}-${project.date}`}
                    className="group scifi-panel rounded-xl overflow-hidden flex flex-col justify-between transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_40px_rgba(0,229,255,0.08)]"
                  >
                    <div>
                      {/* Custom Sci-Fi Technical Schematic */}
                      <div className="relative aspect-[16/9] overflow-hidden border-b border-slate-800/80 bg-[#070B14]">
                        <img
                          src={asset.src}
                          alt={asset.alt}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        <div className="absolute top-3 left-3">
                          <span
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border bg-[#070B14]/90 backdrop-blur-sm font-mono text-[10px] tracking-wider uppercase"
                            style={{
                              borderColor: `${asset.accent}66`,
                              color: asset.accent,
                            }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: asset.accent }}
                            />
                            {asset.codeTag}
                          </span>
                        </div>
                        {project.date && (
                          <span className="absolute top-3 right-3 px-2 py-0.5 rounded bg-[#070B14]/85 border border-slate-800 font-mono text-[10px] text-slate-300">
                            {project.date}
                          </span>
                        )}
                      </div>

                      <div className="p-6">
                        <h3 className="font-serif text-xl font-semibold text-slate-50 group-hover:text-[#00E5FF] transition-colors">
                          {project.name}
                        </h3>
                        {project.bullet_points.length > 0 && (
                          <ul className="mt-3 space-y-1.5 text-sm text-slate-300 leading-relaxed list-disc pl-5 marker:text-slate-500">
                            {project.bullet_points.map((point) => (
                              <li key={point}>{point}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    {project.link && (
                      <div className="px-6 pb-5 pt-3 border-t border-slate-800/70">
                        <a
                          href={project.link}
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
                          Inspect system ↗
                        </a>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* 05 // INTERACTIVE CS LAB */}
        <section id="arcade" className="scroll-mt-24 space-y-6">
          <div className="border-b border-slate-800/80 pb-4">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#A78BFA]">
              {"05 // INTERACTIVE CS LAB"}
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-50 mt-1.5">
              Interactive CS Lab
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Race Dijkstra shortest-path relaxations, mutate &amp; traverse live BSTs, or benchmark
              your engineering trivia score.
            </p>
          </div>

          <ArcadeSection embedded />
        </section>

        {/* 06 // ACADEMIC & HONORS */}
        {(education.length > 0 || awards.length > 0 || skills.length > 0) && (
          <section id="education" className="scroll-mt-24 space-y-12">
            {(education.length > 0 || awards.length > 0) && (
              <div className="space-y-6">
                <div className="border-b border-slate-800/80 pb-4">
                  <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#10B981]">
                    {"06 // ACADEMIC & HONORS"}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">
                    Graduate degrees in Computer Science &amp; Physics alongside national research
                    distinctions.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {education.length > 0 && (
                    <div className="space-y-4">
                      <h2 className="font-serif text-2xl font-semibold text-slate-50">Education</h2>
                      <div className="space-y-4">
                        {education.map((edu) => (
                          <article
                            key={`${edu.university_name}-${edu.degree}-${edu.time}`}
                            className="scifi-panel rounded-xl p-5"
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <h3 className="font-serif text-lg font-semibold text-slate-50">
                                {[edu.degree_type, edu.degree].filter(Boolean).join(" ")}
                              </h3>
                              <span className="font-mono text-xs text-[#10B981]">{edu.time}</span>
                            </div>
                            <p className="text-sm text-slate-300 mt-1">
                              {edu.university_name}
                              {edu.location ? ` · ${edu.location}` : ""}
                              {edu.gpa ? ` · GPA ${edu.gpa}` : ""}
                            </p>
                            {edu.transcript.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-1.5">
                                {edu.transcript.map((course) => (
                                  <span
                                    key={course}
                                    className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#070B14] border border-slate-800 text-slate-400"
                                  >
                                    {course}
                                  </span>
                                ))}
                              </div>
                            )}
                          </article>
                        ))}
                      </div>
                    </div>
                  )}

                  {awards.length > 0 && (
                    <div className="space-y-4">
                      <h2 className="font-serif text-2xl font-semibold text-slate-50">Awards</h2>
                      <div className="space-y-4">
                        {awards.map((award) => (
                          <article key={award.name} className="scifi-panel rounded-xl p-5">
                            <div className="flex items-start gap-2.5">
                              <span
                                aria-hidden="true"
                                className="mt-2 w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 shadow-[0_0_8px_#F59E0B]"
                              />
                              <div>
                                <h3 className="font-serif text-lg font-semibold text-slate-50">
                                  {award.name}
                                </h3>
                                <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                                  {award.explanation}
                                </p>
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Technical Skills Matrix */}
            {skills.length > 0 && (
              <div id="skills" className="scroll-mt-24 space-y-5">
                <div className="flex items-baseline justify-between gap-4">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#00E5FF]">
                      {"06B // COMPUTE & STACK MATRIX"}
                    </p>
                    <h2 className="font-serif text-2xl font-semibold text-slate-50 mt-1">
                      Technical Skills
                    </h2>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {skills.map((group) => (
                    <div key={group.category} className="scifi-panel rounded-xl p-5">
                      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#00E5FF] mb-3">
                        {formatCategoryLabel(group.category)}
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {group.skills.map((skill) => (
                          <span
                            key={skill}
                            className="text-xs font-mono px-2.5 py-1 rounded-md bg-[#070B14] border border-slate-800 text-slate-200 hover:border-[#00E5FF]/40 transition-colors"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* 07 // OPEN CHANNEL */}
        <section
          id="contact"
          className="scroll-mt-24 scifi-panel rounded-2xl p-6 sm:p-8 border-[#00E5FF]/20"
        >
          <div className="grid grid-cols-1 md:grid-cols-[1fr_1.4fr] gap-8">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#00E5FF]">
                {"07 // OPEN CHANNEL"}
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-50 mt-1.5">
                Contact
              </h2>
              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                Direct channel for ML engineering roles, research collaborations, or systems
                architecture inquiries.
              </p>
              <dl className="mt-6 space-y-3 text-sm">
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    Email
                  </dt>
                  <dd className="mt-0.5">
                    <a
                      href={`mailto:${email}`}
                      className="font-mono text-sm text-[#00E5FF] hover:underline"
                    >
                      {email}
                    </a>
                  </dd>
                </div>
                {phone && (
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                      Phone
                    </dt>
                    <dd className="mt-0.5 font-mono text-sm text-slate-200">{phone}</dd>
                  </div>
                )}
              </dl>
            </div>

            <form onSubmit={handleContactSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="contact-name"
                  className="block font-mono text-xs uppercase tracking-wider text-slate-400"
                >
                  Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Ada Lovelace"
                  className="mt-1.5 w-full rounded-lg border border-slate-700/80 bg-[#070B14]/90 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#00E5FF]"
                />
              </div>
              <div>
                <label
                  htmlFor="contact-email"
                  className="block font-mono text-xs uppercase tracking-wider text-slate-400"
                >
                  Email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="engineer@domain.com"
                  className="mt-1.5 w-full rounded-lg border border-slate-700/80 bg-[#070B14]/90 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#00E5FF]"
                />
              </div>
              <div>
                <label
                  htmlFor="contact-message"
                  className="block font-mono text-xs uppercase tracking-wider text-slate-400"
                >
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  value={form.message}
                  onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                  placeholder="What system or research problem are you working on?"
                  className="mt-1.5 w-full rounded-lg border border-slate-700/80 bg-[#070B14]/90 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#00E5FF]"
                />
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="submit"
                  className="px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider rounded-lg bg-[#00E5FF] text-[#070B14] hover:bg-[#38EDFF] transition-colors cursor-pointer shadow-[0_0_20px_rgba(0,229,255,0.2)]"
                >
                  Transmit Message
                </button>
                {formNotice && <p className="font-mono text-xs text-slate-300">{formNotice}</p>}
              </div>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
};
