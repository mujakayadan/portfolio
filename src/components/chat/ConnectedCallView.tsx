import { useCallback, useEffect, useRef, useState } from "react";
import type { ActivitySite } from "../../services/activityLogger";
import { PERSONA_MEDIA } from "./types";

interface ConnectedCallViewProps {
  site: ActivitySite;
  animate: boolean;
  onContinueToChat: () => void;
  onHangUp: () => void;
}

export function ConnectedCallView({
  site,
  animate,
  onContinueToChat,
  onHangUp,
}: ConnectedCallViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const isBlog = site === "blog";

  const attemptPlay = useCallback(async (mutedOverride?: boolean) => {
    const video = videoRef.current;
    if (!video) return;
    if (typeof mutedOverride === "boolean") {
      video.muted = mutedOverride;
      setIsMuted(mutedOverride);
    }
    try {
      const result = video.play();
      if (result && typeof result.then === "function") {
        await result;
      }
      setAutoplayBlocked(false);
      setMediaError(null);
    } catch (error) {
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        setAutoplayBlocked(true);
        return;
      }
      setMediaError("Video greeting unavailable right now.");
    }
  }, []);

  useEffect(() => {
    void attemptPlay();
  }, [attemptPlay]);

  const handleToggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      if (videoRef.current) {
        videoRef.current.muted = next;
      }
      return next;
    });
  };

  const handleReplay = () => {
    const video = videoRef.current;
    setMediaError(null);
    if (!video) return;
    try {
      video.currentTime = 0;
    } catch {
      // Ignore seek errors when media is not yet loaded.
    }
    void attemptPlay();
  };

  const handleMediaError = () => {
    setMediaError("Video greeting unavailable in this browser.");
  };

  return (
    <section
      aria-label="Connected call with muja.agent"
      className={`muja-panel-enter mb-3 w-[min(92vw,360px)] overflow-hidden rounded-2xl border shadow-2xl ${
        isBlog
          ? "bg-[#141413] text-[#FAF9F6] border-[#2C2C2A]"
          : "bg-[#0B1120]/98 text-slate-100 border-[#00E5FF]/35 shadow-[0_0_40px_rgba(0,229,255,0.16)]"
      }`}
    >
      <header
        className={`flex items-center justify-between border-b px-4 py-3 ${
          isBlog ? "border-white/10" : "border-slate-800"
        }`}
      >
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full bg-[#10B981] ${animate ? "muja-led-blink" : ""}`}
          />
          <div>
            <p className="font-mono text-xs font-semibold text-white">muja.agent</p>
            <p
              className={`font-mono text-[10px] uppercase tracking-wider ${
                isBlog ? "text-[#34D399]" : "text-[#10B981]"
              }`}
            >
              Connected
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onHangUp}
          aria-label="Hang up call"
          className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 cursor-pointer"
        >
          Hang Up
        </button>
      </header>

      <div className="flex flex-col items-center px-5 py-6 text-center">
        <div className="relative mb-5 flex h-48 w-48 items-center justify-center">
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-1.5 rounded-full border-2 ${
              isBlog ? "border-[#10B981]/50" : "border-[#00E5FF]/55"
            } ${animate ? "muja-halo-pulse" : ""}`}
          />
          <div className="relative h-44 w-44 overflow-hidden rounded-full border-2 border-white/15 bg-[#070B14] shadow-xl">
            <video
              ref={videoRef}
              src={PERSONA_MEDIA.videoSrc}
              poster={PERSONA_MEDIA.posterSrc}
              playsInline
              autoPlay
              muted={isMuted}
              onEnded={onContinueToChat}
              onError={handleMediaError}
              onCanPlay={() => setMediaError(null)}
              className="h-full w-full object-cover"
            >
              <track
                kind="captions"
                src={PERSONA_MEDIA.captionsSrc}
                label="English captions"
                srcLang="en"
                default
              />
            </video>
          </div>
        </div>

        {mediaError ? (
          <div
            role="status"
            className="mb-4 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
          >
            {mediaError}
          </div>
        ) : autoplayBlocked ? (
          <button
            type="button"
            onClick={() => void attemptPlay(true)}
            className={`mb-4 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              isBlog
                ? "border-[#60A5FA]/50 bg-[#1D4ED8]/25 text-[#BFDBFE] hover:bg-[#1D4ED8]/40"
                : "border-[#00E5FF]/50 bg-[#00E5FF]/15 text-[#00E5FF] hover:bg-[#00E5FF]/25"
            }`}
          >
            Tap to play greeting (muted)
          </button>
        ) : (
          <p className={`mb-4 text-xs ${isBlog ? "text-[#FAF9F6]/70" : "text-slate-400"}`}>
            Playing greeting clip — transitions to live chat automatically.
          </p>
        )}

        <div className="mb-4 flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? "Unmute greeting video" : "Mute greeting video"}
            aria-pressed={isMuted}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              isBlog
                ? "border-white/15 bg-white/5 text-[#FAF9F6] hover:bg-white/15"
                : "border-slate-700 bg-slate-900 text-slate-200 hover:border-[#00E5FF]/50"
            }`}
          >
            {isMuted ? "Unmute" : "Mute"}
          </button>

          <button
            type="button"
            onClick={handleReplay}
            aria-label="Replay greeting video"
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              isBlog
                ? "border-white/15 bg-white/5 text-[#FAF9F6] hover:bg-white/15"
                : "border-slate-700 bg-slate-900 text-slate-200 hover:border-[#00E5FF]/50"
            }`}
          >
            Replay
          </button>
        </div>

        <button
          type="button"
          onClick={onContinueToChat}
          className={`w-full rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
            isBlog
              ? "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
              : "bg-[#00E5FF] text-[#070B14] hover:bg-[#38EDFF]"
          }`}
        >
          {mediaError ? "Continue to Chat" : "Skip to Chat"}
        </button>
      </div>
    </section>
  );
}
