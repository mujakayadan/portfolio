import { type RefObject, useEffect, useRef } from "react";
import { anchors } from "./studioTrack";

export interface Timing {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

function mouth(letter: string) {
  if (!letter || /[pbm\s.,!?]/i.test(letter)) return 0;
  if (/[uw]/i.test(letter)) return 6;
  if (/[oq]/i.test(letter)) return 7;
  if (/a/i.test(letter)) return 5;
  if (/e/i.test(letter)) return 10;
  if (/[iy]/i.test(letter)) return 9;
  if (/[fv]/i.test(letter)) return 11;
  if (/[szct]/i.test(letter)) return 2;
  if (/h/i.test(letter)) return 4;
  if (/[rj]/i.test(letter)) return 8;
  if (/[ln]/i.test(letter)) return 1;
  return 3;
}

export function poseAt(timing: Timing | undefined, time: number) {
  const rest = { from: 0, to: 0, mix: 0 };
  if (!timing) return rest;
  const index = timing.character_end_times_seconds.findIndex((end) => end > time);
  if (index < 0) return rest;
  const start = timing.character_start_times_seconds[index];
  const end = timing.character_end_times_seconds[index];
  if (time < start) return rest;
  const from = mouth(timing.characters[index]);
  const to = mouth(timing.characters[index + 1]);
  return { from, to, mix: Math.max(0, 1 - (end - time) / Math.min(0.065, end - start)) };
}

interface Props {
  audio: RefObject<HTMLAudioElement | null>;
  timing?: Timing;
  animate: boolean;
}

export function StudioPortrait({ audio, timing, animate }: Props) {
  const alignment = useRef(timing);
  useEffect(() => {
    alignment.current = timing;
  }, [timing]);
  const surface = useRef<HTMLCanvasElement>(null);
  const movie = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = movie.current;
    const canvas = surface.current;
    if (!video || !canvas || typeof window.CanvasRenderingContext2D === "undefined") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const sheet = new Image();
    sheet.src = "/persona/speech.webp";
    const portrait = new Image();
    portrait.src = "/persona/studio.webp";
    const overlay = document.createElement("canvas");
    overlay.width = 150;
    overlay.height = 104;
    const patch = overlay.getContext("2d");
    if (!patch) return;
    // The video is a silent 201-frame take followed by the same frames reversed.
    // Each tracked anchor locates a mouth patch in the 600px camera crop.
    const mask = patch.createRadialGradient(75, 48, 42, 75, 48, 73);
    const edge = patch.createLinearGradient(0, 0, 0, 104);
    edge.addColorStop(0, "transparent");
    edge.addColorStop(0.15, "white");
    edge.addColorStop(0.77, "white");
    edge.addColorStop(1, "transparent");
    mask.addColorStop(0, "white");
    mask.addColorStop(1, "transparent");
    let frame = 0;
    let previous = -1;
    let resting = false;
    if (animate)
      void video.play().catch(() => {
        /* Keep the studio still when video playback is blocked. */
      });
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (now - previous < 38 || !sheet.naturalWidth || !portrait.naturalWidth || document.hidden)
        return;
      previous = now;
      const useMovie = animate && video.readyState >= 2 && !video.paused;
      const n = useMovie ? Math.floor(video.currentTime * 25) % 402 : 130;
      const [x, y] = anchors[n < 201 ? n : 401 - n];
      const player = audio.current;
      const still = !useMovie && (!player || player.paused);
      if (still && resting) return;
      resting = still;
      const pose = poseAt(
        alignment.current,
        player && !player.paused ? player.currentTime + 0.022 : -1,
      );
      ctx.drawImage(useMovie ? video : portrait, 0, 0, 600, 600);
      patch.globalCompositeOperation = "source-over";
      patch.globalAlpha = 1;
      const layer = (id: number) =>
        patch.drawImage(sheet, (id % 4) * 224, Math.floor(id / 4) * 156, 224, 156, 0, 0, 150, 104);
      layer(pose.from);
      if (pose.mix > 0) {
        patch.globalAlpha = pose.mix;
        layer(pose.to);
      }
      patch.globalAlpha = 1;
      patch.globalCompositeOperation = "destination-in";
      patch.fillStyle = mask;
      patch.fillRect(0, 0, 150, 104);
      patch.fillStyle = edge;
      patch.fillRect(0, 0, 150, 104);
      ctx.drawImage(overlay, x, y);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      video.pause();
    };
  }, [animate, audio]);
  return (
    <>
      <video
        hidden
        ref={movie}
        muted
        loop
        playsInline
        src="/persona/studio.mp4"
        preload={animate ? "auto" : "none"}
      />
      <canvas
        ref={surface}
        role="img"
        aria-label="Muja’s AI video portrait"
        width="600"
        height="600"
      />
    </>
  );
}
