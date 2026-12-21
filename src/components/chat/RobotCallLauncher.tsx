import type { ActivitySite } from "../../services/activityLogger";

interface RobotCallLauncherProps {
  site: ActivitySite;
  animate: boolean;
  onClick: () => void;
}

export function RobotCallLauncher({ site, animate, onClick }: RobotCallLauncherProps) {
  const isBlog = site === "blog";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Talk to muja.agent"
      className={`call-launcher group relative flex items-center gap-3 rounded-full pl-2 pr-2 sm:pr-4 py-1.5 shadow-2xl border transition-all cursor-pointer focus:outline-none focus-visible:ring-2 ${
        isBlog
          ? "bg-[#141413] text-[#FAF9F6] border-[#141413] hover:border-[#1D4ED8] focus-visible:ring-[#1D4ED8]"
          : "bg-[#0B1120]/95 text-slate-100 border-[#00E5FF]/45 hover:border-[#00E5FF] shadow-[0_0_28px_rgba(0,229,255,0.22)] focus-visible:ring-[#00E5FF]"
      }`}
    >
      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center">
        {animate && (
          <>
            <span
              aria-hidden="true"
              className={`muja-ring-pulse-1 pointer-events-none absolute inset-0 rounded-full border ${
                isBlog ? "border-[#10B981]/60" : "border-[#00E5FF]/70"
              }`}
            />
            <span
              aria-hidden="true"
              className={`muja-ring-pulse-2 pointer-events-none absolute inset-0 rounded-full border ${
                isBlog ? "border-[#1D4ED8]/50" : "border-[#8B5CF6]/70"
              }`}
            />
          </>
        )}

        <span
          className={`relative flex h-11 w-11 items-center justify-center rounded-full border ${
            isBlog
              ? "bg-[#1F2430] border-[#FAF9F6]/20"
              : "bg-[#070B14] border-[#00E5FF]/40 group-hover:bg-[#0D1629]"
          }`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 56 56"
            className="h-9 w-9 overflow-visible"
            fill="none"
          >
            {/* Antenna */}
            <line
              x1="24"
              y1="8"
              x2="24"
              y2="15"
              stroke={isBlog ? "#93C5FD" : "#00E5FF"}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle
              cx="24"
              cy="6.5"
              r="3"
              fill="#10B981"
              className={animate ? "muja-led-blink" : undefined}
            />

            {/* Ear bolts */}
            <rect
              x="6.5"
              y="24"
              width="4.5"
              height="9"
              rx="2"
              fill={isBlog ? "#60A5FA" : "#8B5CF6"}
            />

            {/* Robot head */}
            <rect
              x="10.5"
              y="15"
              width="27"
              height="24"
              rx="7.5"
              fill={isBlog ? "#2A303E" : "#0E172B"}
              stroke={isBlog ? "#93C5FD" : "#00E5FF"}
              strokeWidth="2"
            />

            {/* Visor */}
            <rect x="14.5" y="20.5" width="19" height="10" rx="4" fill="#070B14" />

            {/* Expressive eyes */}
            <circle cx="20" cy="25.5" r="2.1" fill={isBlog ? "#60A5FA" : "#00E5FF"} />
            <circle cx="28" cy="25.5" r="2.1" fill={isBlog ? "#60A5FA" : "#00E5FF"} />

            {/* Voice grill */}
            <line
              x1="19"
              y1="34.5"
              x2="29"
              y2="34.5"
              stroke="#10B981"
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* Handset held by robot */}
            <g className={animate ? "muja-handset-jiggle" : undefined}>
              <path
                d="M42.8 18.2c-2.6-.5-4.8 1.1-5.2 3.3l-.5 2.7c-.2 1 .2 2 1 2.6l1.3 1c-.6 3.5-2.1 6.7-4.2 9.4l-1.4-.9c-.9-.6-2-.7-3-.2l-2.3 1.1c-2 1-2.8 3.6-1.7 5.8l.9 1.7c.9 1.7 2.9 2.4 4.7 1.6 7.9-3.6 14.3-11.2 15.8-20.3.3-2.2-.8-4.4-2.8-5.3l-2.6-2.5Z"
                fill="#10B981"
                stroke="#070B14"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M46.5 22.2c2.1 1.1 3.3 3.2 3.2 5.6"
                stroke={isBlog ? "#34D399" : "#00E5FF"}
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </g>
          </svg>
        </span>
      </span>

      <span className="call-label hidden sm:flex flex-col items-start text-left leading-tight">
        <span
          className={`flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] uppercase ${
            isBlog ? "text-[#34D399]" : "text-[#10B981]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`inline-block h-1.5 w-1.5 rounded-full bg-[#10B981] ${
              animate ? "muja-led-blink" : ""
            }`}
          />
          Talk to
        </span>
        <span className="font-mono text-xs font-semibold tracking-tight text-white">
          muja.agent
        </span>
      </span>
    </button>
  );
}
