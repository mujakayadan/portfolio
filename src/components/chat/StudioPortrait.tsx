import { type RefObject, useEffect, useRef } from "react";
import { anchors } from "./studioTrack";

export type Timing = string;

// Each hex digit is a studio mouth position sampled every 20 ms.
// Blend across a sound boundary without blurring the middle of a closure.
export function poseAt(timing: Timing | undefined, time: number) {
  const rest = { from: 0, to: 0, mix: 0 };
  if (!timing || time < 0 || time * 50 >= timing.length) return rest;
  const sample = time * 50;
  const boundary = Math.round(sample);
  const read = (index: number) => Number.parseInt(timing[index] ?? "0", 16);
  const from = read(boundary - 1);
  const to = read(boundary);
  if (from !== to) return { from, to, mix: 0.5 + (sample - boundary) / 3 };
  const offset = sample - boundary;
  if (offset < 0) return { from: read(boundary - 2), to, mix: 0.5 + (1 + offset) / 3 };
  return { from, to: read(boundary + 1), mix: 0.5 + (offset - 1) / 3 };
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
    let videoTime: number | undefined;
    let videoFrame = 0;
    const trackFrame: VideoFrameRequestCallback = (_, metadata) => {
      videoTime = metadata.mediaTime;
      videoFrame = video.requestVideoFrameCallback(trackFrame);
    };
    if (animate && video.requestVideoFrameCallback)
      videoFrame = video.requestVideoFrameCallback(trackFrame);
    if (animate)
      void video.play().catch(() => {
        /* Keep the studio still when video playback is blocked. */
      });
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (
        (audio.current?.paused && now - previous < 38) ||
        !sheet.naturalWidth ||
        !portrait.naturalWidth ||
        document.hidden
      )
        return;
      previous = now;
      const useMovie = animate && video.readyState >= 2 && !video.paused;
      const n = useMovie ? Math.round((videoTime ?? video.currentTime) * 25) % 402 : 130;
      const [x, y] = anchors[n < 201 ? n : 401 - n];
      const player = audio.current;
      const still = !useMovie && (!player || player.paused);
      if (still && resting) return;
      resting = still;
      const pose = poseAt(
        alignment.current,
        player && !player.paused ? player.currentTime + 0.035 : -1,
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
      if (videoFrame) video.cancelVideoFrameCallback(videoFrame);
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
