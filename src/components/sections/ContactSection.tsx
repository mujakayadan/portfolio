import { type FormEvent, useState } from "react";
import { safeEmail, safeHttpUrl } from "../../lib/portfolioFacts";
import { trackActivity } from "../../services/activityLogger";
import type { YarbaPersonalInfo } from "../../types/yarba";

interface ContactSectionProps {
  personal: YarbaPersonalInfo | null;
}

export const ContactSection = ({ personal }: ContactSectionProps) => {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [formNotice, setFormNotice] = useState<string | null>(null);

  const email = safeEmail(personal?.email);
  const phone = personal?.phone?.trim() ? personal.phone.trim() : null;
  const github = safeHttpUrl(personal?.github);
  const linkedin = safeHttpUrl(personal?.linkedin);

  const handleContactSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setFormNotice("Please fill in your name, email, and message.");
      return;
    }

    if (email) {
      const subject = encodeURIComponent(`Portfolio inquiry from ${form.name.trim()}`);
      const body = encodeURIComponent(
        `Name: ${form.name.trim()}\nEmail: ${form.email.trim()}\n\n${form.message.trim()}`,
      );
      window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
      setFormNotice(
        "Finish sending in your email app. If it didn’t open, copy your draft and use the email address shown here.",
      );
    } else {
      setFormNotice("Email is unavailable.");
    }
    trackActivity({ site: "portfolio", event: "contact_submit" });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-[1fr_1.4fr] gap-8">
      <div className="space-y-5">
        <div>
          <h2>Contact</h2>
          <p className="mt-4 text-slate-300">
            Working on an engineering problem or a research question? Tell me what you’ve tried and
            where you’re stuck.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {github && (
            <a
              href={github}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 font-mono text-xs rounded-lg border border-slate-700 bg-[#070B14] text-slate-200 hover:border-[#00E5FF]/50 hover:text-[#00E5FF] transition-colors"
            >
              GitHub ↗
            </a>
          )}
          {linkedin && (
            <a
              href={linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 font-mono text-xs rounded-lg border border-slate-700 bg-[#070B14] text-slate-200 hover:border-[#8B5CF6]/50 hover:text-[#A78BFA] transition-colors"
            >
              LinkedIn ↗
            </a>
          )}
        </div>

        <dl className="space-y-3 text-sm pt-2 border-t border-slate-800/70">
          {email && (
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
          )}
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

      {email ? (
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
              autoComplete="name"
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
              autoComplete="email"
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
              className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#65eee1] text-[#070B14] hover:bg-white"
            >
              Open email draft ↗
            </button>
            {formNotice && (
              <p role="status" className="font-mono text-xs text-slate-300">
                {formNotice}
              </p>
            )}
          </div>
        </form>
      ) : (
        <p>Email is unavailable. You can find my public profiles in the footer.</p>
      )}
    </div>
  );
};
