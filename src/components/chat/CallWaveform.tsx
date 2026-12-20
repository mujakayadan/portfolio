import type { ActivitySite } from "../../services/activityLogger";

interface CallWaveformProps {
  active: boolean;
  animate: boolean;
  site: ActivitySite;
  variant?: "ring" | "voice";
}

const WAVE_BARS = [
  { id: "b1", height: 34, delay: "0s" },
  { id: "b2", height: 64, delay: "0.14s" },
  { id: "b3", height: 92, delay: "0.28s" },
  { id: "b4", height: 52, delay: "0.18s" },
  { id: "b5", height: 100, delay: "0.06s" },
  { id: "b6", height: 74, delay: "0.32s" },
  { id: "b7", height: 46, delay: "0.22s" },
  { id: "b8", height: 84, delay: "0.1s" },
  { id: "b9", height: 38, delay: "0.26s" },
] as const;

export function CallWaveform({ active, animate, site, variant = "voice" }: CallWaveformProps) {
  const isBlog = site === "blog";
  const barColor = variant === "ring" ? "bg-[#10B981]" : isBlog ? "bg-[#60A5FA]" : "bg-[#00E5FF]";

  return (
    <div
      aria-hidden="true"
      className={`flex items-center gap-1 ${variant === "ring" ? "h-6" : "h-4"}`}
    >
      {WAVE_BARS.map((bar) => (
        <span
          key={bar.id}
          className={`w-[3px] rounded-full ${barColor} ${active && animate ? "muja-wave-bar" : ""}`}
          style={{
            height: `${active ? bar.height : 28}%`,
            animationDelay: active && animate ? bar.delay : undefined,
            opacity: active ? 0.92 : 0.4,
          }}
        />
      ))}
    </div>
  );
}
