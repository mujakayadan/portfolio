import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { safeEmail, safeHttpUrl } from "../../lib/portfolioFacts";
import { trackActivity } from "../../services/activityLogger";
import type { YarbaPersonalInfo } from "../../types/yarba";
import { useIsActiveViewport, usePrefersReducedMotion } from "./motion";

type HandshakeStage = "IDLE" | "SYN" | "SYN-ACK" | "ACK" | "ESTABLISHED";

interface ContactSectionProps {
  personal: YarbaPersonalInfo | null;
}

const HANDSHAKE_STEPS: readonly Exclude<HandshakeStage, "IDLE">[] = [
  "SYN",
  "SYN-ACK",
  "ACK",
  "ESTABLISHED",
];

function handshakeLogLine(stage: HandshakeStage, channel: string | null): string {
  switch (stage) {
    case "SYN":
      return `client -> control-plane [SYN] seq=0 target=${channel ?? "channel"}`;
    case "SYN-ACK":
      return "control-plane -> client [SYN-ACK] seq=0 ack=1 win=65535";
    case "ACK":
      return "client -> control-plane [ACK] seq=1 ack=1";
    case "ESTABLISHED":
      return `channel ESTABLISHED (${channel ?? "direct"})`;
    default:
      return "socket CLOSED — click any channel to initiate handshake";
  }
}

export const ContactSection = ({ personal }: ContactSectionProps) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<number[]>([]);
  const reducedMotion = usePrefersReducedMotion();
  const isActive = useIsActiveViewport(sectionRef);

  const [stage, setStage] = useState<HandshakeStage>("IDLE");
  const [activeChannel, setActiveChannel] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [formNotice, setFormNotice] = useState<string | null>(null);

  const email = safeEmail(personal?.email);
  const phone = personal?.phone?.trim() ? personal.phone.trim() : null;
  const github = safeHttpUrl(personal?.github);
  const linkedin = safeHttpUrl(personal?.linkedin);

  const clearTimers = useCallback(() => {
    for (const timer of timersRef.current) {
      window.clearTimeout(timer);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const triggerHandshake = (channel: string) => {
    clearTimers();
    setActiveChannel(channel);

    if (reducedMotion || !isActive) {
      setStage("ESTABLISHED");
      return;
    }

    setStage("SYN");
    timersRef.current = [
      window.setTimeout(() => setStage("SYN-ACK"), 280),
      window.setTimeout(() => setStage("ACK"), 560),
      window.setTimeout(() => setStage("ESTABLISHED"), 840),
    ];
  };

  const handleContactSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setFormNotice("Please fill in your name, email, and message.");
      return;
    }
    triggerHandshake("smtp.mailto");
    if (email) {
      const subject = encodeURIComponent(`Portfolio inquiry from ${form.name.trim()}`);
      const body = encodeURIComponent(
        `Name: ${form.name.trim()}\nEmail: ${form.email.trim()}\n\n${form.message.trim()}`,
      );
      window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
      setFormNotice("Handshake established — opening your email client to finish sending.");
    } else {
      setFormNotice("Direct email endpoint is currently unavailable.");
    }
    trackActivity({ site: "portfolio", event: "contact_submit" });
    setForm({ name: "", email: "", message: "" });
  };

  const activeStepIndex = stage === "IDLE" ? -1 : HANDSHAKE_STEPS.indexOf(stage);

  return (
    <div
      ref={sectionRef}
      className="scifi-panel rounded-2xl p-6 sm:p-8 border-[#00E5FF]/20 space-y-6"
    >
      {/* TCP 3-Way Handshake Status Lane */}
      <div className="rounded-xl border border-slate-800/80 bg-[#060912]/90 p-4 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] mb-3">
          <span className="text-slate-400">
            {"tcp.handshake // "}
            <span className="text-[#00E5FF]">{stage}</span>
          </span>
          <span className={stage === "ESTABLISHED" ? "text-[#10B981]" : "text-slate-500"}>
            {stage === "ESTABLISHED" ? "● link up" : "○ standby"}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {HANDSHAKE_STEPS.map((step, idx) => {
            const reached = activeStepIndex >= idx;
            const current = stage === step;
            return (
              <div
                key={step}
                className={`rounded-md border px-2 py-1.5 text-center text-[10px] sm:text-[11px] transition-colors ${
                  reached
                    ? step === "ESTABLISHED"
                      ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981]"
                      : "border-[#00E5FF]/50 bg-[#00E5FF]/12 text-[#00E5FF]"
                    : "border-slate-800 bg-[#0B1120]/60 text-slate-500"
                } ${current && !reducedMotion && isActive ? "animate-pulse" : ""}`}
              >
                {step}
              </div>
            );
          })}
        </div>

        <p className="mt-2.5 text-[11px] text-slate-400 truncate" aria-live="polite">
          {handshakeLogLine(stage, activeChannel)}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_1.4fr] gap-8">
        <div className="space-y-5">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#00E5FF]">
              {"tcp.connect // open channel"}
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-50 mt-1.5">
              Contact
            </h2>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Initiate a direct channel for ML engineering roles, research collaborations, or
              systems architecture inquiries.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => triggerHandshake("direct.tcp")}
              className="px-3.5 py-2 font-mono text-xs rounded-lg border border-[#00E5FF]/40 bg-[#00E5FF]/10 text-[#00E5FF] hover:bg-[#00E5FF]/20 transition-colors cursor-pointer"
            >
              Send SYN
            </button>
            {github && (
              <a
                href={github}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => triggerHandshake("github")}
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
                onClick={() => triggerHandshake("linkedin")}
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
                    onClick={() => triggerHandshake("mailto")}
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
    </div>
  );
};
