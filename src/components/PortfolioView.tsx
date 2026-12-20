import { type FormEvent, useEffect, useState } from "react";
import { getDetailPath, getEntryTitle } from "../data/publications";
import { trackActivity } from "../services/activityLogger";
import { fetchPortfolioContent } from "../services/yarbaApi";
import type { PublicationEntry } from "../types/content";
import type { YarbaPortfolioContent } from "../types/yarba";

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
    "Designing machine learning systems, computer vision pipelines, and empirical research across genomics, physics, and edge AI.";
  const avatarSrc = personal?.profile_picture_url?.trim() || "/logo.png";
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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-24 space-y-20">
      {/* Overview / Hero */}
      <section id="overview" className="scroll-mt-24 pb-12 border-b border-[#E5E3DC]">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <img
            src={avatarSrc}
            alt={fullName}
            className="w-20 h-20 rounded-full object-cover border border-[#E5E3DC] bg-white shrink-0"
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1D4ED8] mb-1.5">
              {headline}
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#141413] tracking-tight">
              {fullName}
            </h1>
          </div>
        </div>

        <p className="mt-6 font-serif text-lg sm:text-xl text-[#3F3F3C] leading-relaxed max-w-3xl">
          {summary}
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <a
            href="/papers"
            onClick={() =>
              trackActivity({ site: "portfolio", event: "blog_cta_click", target: "/papers" })
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-[#141413] text-[#FAF9F6] hover:bg-[#1D4ED8] transition-colors"
          >
            Read Research &amp; Papers →
          </a>
          <a
            href={github}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 text-sm font-medium rounded-lg border border-[#E5E3DC] bg-white text-[#141413] hover:border-[#141413] transition-colors"
          >
            GitHub ↗
          </a>
          <a
            href={linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 text-sm font-medium rounded-lg border border-[#E5E3DC] bg-white text-[#141413] hover:border-[#141413] transition-colors"
          >
            LinkedIn ↗
          </a>
          <a
            href="#contact"
            className="px-4 py-2 text-sm font-medium rounded-lg border border-[#E5E3DC] bg-white text-[#141413] hover:border-[#141413] transition-colors"
          >
            Contact
          </a>
        </div>
      </section>

      {/* Featured Research & Papers */}
      {featuredPapers.length > 0 && (
        <section aria-label="Featured Research" className="space-y-5">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#1D4ED8]">
                Research &amp; Writing
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#141413] mt-1">
                Selected Papers
              </h2>
            </div>
            <a href="/papers" className="text-sm font-medium text-[#1D4ED8] hover:underline">
              All {featuredPapers.length}+ publications →
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {featuredPapers.slice(0, 4).map((paper) => (
              <a
                key={paper.slug}
                href={getDetailPath(paper)}
                className="group block bg-white border border-[#E5E3DC] rounded-xl p-5 hover:border-[#141413]/50 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#5C5C58] mb-2">
                  <span>{paper.date}</span>
                  {paper.doi && <span className="font-mono text-[11px]">DOI {paper.doi}</span>}
                </div>
                <h3 className="font-serif text-lg font-semibold text-[#141413] group-hover:text-[#1D4ED8] transition-colors leading-snug line-clamp-2">
                  {getEntryTitle(paper)}
                </h3>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {paper.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#F2F0E8] text-[#5C5C58]"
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

      {/* Experience */}
      {experiences.length > 0 && (
        <section id="experience" className="scroll-mt-24 space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1D4ED8]">Career</p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#141413] mt-1">
              Work Experience
            </h2>
          </div>

          <div className="space-y-5">
            {experiences.map((exp) => (
              <article
                key={`${exp.company}-${exp.job_title}-${exp.time}`}
                className="bg-white border border-[#E5E3DC] rounded-xl p-6"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-[#141413]">
                      {exp.job_title}
                    </h3>
                    <p className="text-sm font-medium text-[#5C5C58] mt-0.5">
                      {exp.company}
                      {exp.location ? ` · ${exp.location}` : ""}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#5C5C58]">{exp.time}</span>
                </div>
                {exp.responsibilities.length > 0 && (
                  <ul className="mt-4 space-y-2 text-sm text-[#3F3F3C] leading-relaxed list-disc pl-5">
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

      {/* Projects */}
      {projects.length > 0 && (
        <section id="projects" className="scroll-mt-24 space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1D4ED8]">
              Engineering
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#141413] mt-1">
              Projects
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {projects.map((project) => (
              <article
                key={`${project.name}-${project.date}`}
                className="bg-white border border-[#E5E3DC] rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-serif text-xl font-semibold text-[#141413]">
                      {project.name}
                    </h3>
                    {project.date && (
                      <span className="text-xs font-mono text-[#5C5C58] shrink-0">
                        {project.date}
                      </span>
                    )}
                  </div>
                  {project.bullet_points.length > 0 && (
                    <ul className="mt-3 space-y-1.5 text-sm text-[#3F3F3C] leading-relaxed list-disc pl-5">
                      {project.bullet_points.map((point) => (
                        <li key={point}>{point}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {project.link && (
                  <div className="mt-5 pt-3 border-t border-[#F2F0E8]">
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
                      className="text-sm font-medium text-[#1D4ED8] hover:underline"
                    >
                      View project ↗
                    </a>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Education & Awards */}
      {(education.length > 0 || awards.length > 0) && (
        <section id="education" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-2 gap-8">
          {education.length > 0 && (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#1D4ED8]">
                  Academic
                </p>
                <h2 className="font-serif text-2xl font-semibold text-[#141413] mt-1">Education</h2>
              </div>
              <div className="space-y-4">
                {education.map((edu) => (
                  <article
                    key={`${edu.university_name}-${edu.degree}-${edu.time}`}
                    className="bg-white border border-[#E5E3DC] rounded-xl p-5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-serif text-lg font-semibold text-[#141413]">
                        {[edu.degree_type, edu.degree].filter(Boolean).join(" ")}
                      </h3>
                      <span className="text-xs font-mono text-[#5C5C58]">{edu.time}</span>
                    </div>
                    <p className="text-sm text-[#5C5C58] mt-1">
                      {edu.university_name}
                      {edu.location ? ` · ${edu.location}` : ""}
                      {edu.gpa ? ` · GPA ${edu.gpa}` : ""}
                    </p>
                    {edu.transcript.length > 0 && (
                      <p className="mt-2.5 text-xs text-[#5C5C58] leading-relaxed">
                        {edu.transcript.join(" · ")}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}

          {awards.length > 0 && (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#1D4ED8]">
                  Recognition
                </p>
                <h2 className="font-serif text-2xl font-semibold text-[#141413] mt-1">Awards</h2>
              </div>
              <div className="space-y-4">
                {awards.map((award) => (
                  <article
                    key={award.name}
                    className="bg-white border border-[#E5E3DC] rounded-xl p-5"
                  >
                    <h3 className="font-serif text-lg font-semibold text-[#141413]">
                      {award.name}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#3F3F3C] leading-relaxed">
                      {award.explanation}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Skills */}
      {skills.length > 0 && (
        <section id="skills" className="scroll-mt-24 space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1D4ED8]">
              Toolkit
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#141413] mt-1">
              Technical Skills
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {skills.map((group) => (
              <div key={group.category} className="bg-white border border-[#E5E3DC] rounded-xl p-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C5C58] mb-3">
                  {formatCategoryLabel(group.category)}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {group.skills.map((skill) => (
                    <span
                      key={skill}
                      className="text-xs font-mono px-2.5 py-1 rounded-md bg-[#F2F0E8] text-[#141413]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Contact */}
      <section
        id="contact"
        className="scroll-mt-24 bg-white border border-[#E5E3DC] rounded-2xl p-6 sm:p-8"
      >
        <div className="grid grid-cols-1 md:grid-cols-[1fr_1.4fr] gap-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1D4ED8]">
              Get in Touch
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#141413] mt-1">
              Contact
            </h2>
            <p className="mt-3 text-sm text-[#5C5C58] leading-relaxed">
              Reach out for research collaborations, ML engineering roles, or technical inquiries.
            </p>
            <dl className="mt-6 space-y-2.5 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wider text-[#5C5C58]">Email</dt>
                <dd>
                  <a href={`mailto:${email}`} className="text-[#1D4ED8] hover:underline">
                    {email}
                  </a>
                </dd>
              </div>
              {phone && (
                <div>
                  <dt className="text-xs uppercase tracking-wider text-[#5C5C58]">Phone</dt>
                  <dd className="text-[#141413]">{phone}</dd>
                </div>
              )}
            </dl>
          </div>

          <form onSubmit={handleContactSubmit} className="space-y-4">
            <div>
              <label htmlFor="contact-name" className="block text-xs font-medium text-[#5C5C58]">
                Name
              </label>
              <input
                id="contact-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Your name"
                className="mt-1 w-full rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label htmlFor="contact-email" className="block text-xs font-medium text-[#5C5C58]">
                Email
              </label>
              <input
                id="contact-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label htmlFor="contact-message" className="block text-xs font-medium text-[#5C5C58]">
                Message
              </label>
              <textarea
                id="contact-message"
                rows={4}
                value={form.message}
                onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                placeholder="What are you working on?"
                className="mt-1 w-full rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div className="flex items-center gap-4">
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#141413] text-[#FAF9F6] hover:bg-[#1D4ED8] transition-colors cursor-pointer"
              >
                Send Message
              </button>
              {formNotice && <p className="text-xs text-[#5C5C58]">{formNotice}</p>}
            </div>
          </form>
        </div>
      </section>
    </div>
  );
};
