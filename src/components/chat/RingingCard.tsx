import type { ActivitySite } from "../../services/activityLogger";
import { CallWaveform } from "./CallWaveform";

interface RingingCardProps {
  site: ActivitySite;
  animate: boolean;
  onAnswer: () => void;
  onDecline: () => void;
}

export function RingingCard({ site, animate, onAnswer, onDecline }: RingingCardProps) {
  const isBlog = site === "blog";

  return (
    <section
      aria-label="Incoming call from muja.agent"
      className={`muja-panel-enter mb-3 w-[min(92vw,340px)] rounded-2xl border p-5 shadow-2xl ${
        isBlog
          ? "bg-[#141413] text-[#FAF9F6] border-[#2C2C2A]"
          : "bg-[#0B1120]/98 text-slate-100 border-[#00E5FF]/35 shadow-[0_0_40px_rgba(0,229,255,0.16)]"
      }`}
    >
      <div className="flex flex-col items-center text-center">
        <span
          className={`mb-4 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.14em] uppercase ${
            isBlog
              ? "border-[#10B981]/40 bg-[#10B981]/10 text-[#34D399]"
              : "border-[#10B981]/45 bg-[#10B981]/10 text-[#10B981]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full bg-[#10B981] ${animate ? "muja-led-blink" : ""}`}
          />
          INCOMING CALL
        </span>

        <div className="relative mb-4 flex h-20 w-20 items-center justify-center">
          {animate && (
            <>
              <span
                aria-hidden="true"
                className={`muja-ring-pulse-1 absolute inset-0 rounded-full border ${
                  isBlog ? "border-[#10B981]/60" : "border-[#00E5FF]/70"
                }`}
              />
              <span
                aria-hidden="true"
                className={`muja-ring-pulse-2 absolute inset-0 rounded-full border ${
                  isBlog ? "border-[#1D4ED8]/50" : "border-[#8B5CF6]/70"
                }`}
              />
            </>
          )}
          <div
            className={`relative flex h-20 w-20 items-center justify-center rounded-full border ${
              isBlog ? "bg-[#1F2430] border-[#FAF9F6]/20" : "bg-[#070B14] border-[#00E5FF]/50"
            }`}
          >
            <svg aria-hidden="true" viewBox="0 0 56 56" className="h-12 w-12" fill="none">
              <line
                x1="28"
                y1="7"
                x2="28"
                y2="15"
                stroke={isBlog ? "#93C5FD" : "#00E5FF"}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle
                cx="28"
                cy="6"
                r="3.2"
                fill="#10B981"
                className={animate ? "muja-led-blink" : undefined}
              />
              <rect
                x="11"
                y="15"
                width="34"
                height="28"
                rx="9"
                fill={isBlog ? "#2A303E" : "#0E172B"}
                stroke={isBlog ? "#93C5FD" : "#00E5FF"}
                strokeWidth="2.2"
              />
              <rect x="16" y="21" width="24" height="12" rx="5" fill="#070B14" />
              <circle cx="23" cy="27" r="2.6" fill={isBlog ? "#60A5FA" : "#00E5FF"} />
              <circle cx="33" cy="27" r="2.6" fill={isBlog ? "#60A5FA" : "#00E5FF"} />
              <line
                x1="22"
                y1="37"
                x2="34"
                y2="37"
                stroke="#10B981"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        <p className="font-mono text-base font-semibold tracking-tight text-white">muja.agent</p>
        <p className={`mt-1 text-xs ${isBlog ? "text-[#FAF9F6]/70" : "text-slate-400"}`}>
          Interactive ops-persona greeting &amp; Q&amp;A line
        </p>

        <div className="my-4">
          <CallWaveform active animate={animate} site={site} variant="ring" />
        </div>

        <div className="flex w-full items-center justify-center gap-4">
          <button
            type="button"
            onClick={onDecline}
            aria-label="Decline call"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 cursor-pointer"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.75 3.75 18 6m0 0 2.25 2.25M18 6l2.25-2.25M18 6l-2.25 2.25M6 18l12-12"
              />
            </svg>
            Decline
          </button>

          <button
            type="button"
            onClick={onAnswer}
            aria-label="Answer call"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#10B981] px-4 py-2.5 text-xs font-semibold text-[#070B14] transition-colors hover:bg-[#34D399] cursor-pointer"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z"
              />
            </svg>
            Answer
          </button>
        </div>
      </div>
    </section>
  );
}
