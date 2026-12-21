import { useEffect, useRef } from "react";
import { useIsActiveViewport, usePrefersReducedMotion } from "../lib/motion";
import { scenes } from "../lib/scenes";

export function Scene({
  world,
  phase,
  destination,
  paused = false,
}: {
  world: keyof typeof scenes;
  phase?: number;
  destination?: number;
  paused?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const visible = useIsActiveViewport(ref);
  const reduced = usePrefersReducedMotion();
  const clock = useRef(0);
  const last = useRef(destination);
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const canvas = ref.current,
      ctx = canvas?.getContext("2d");
    if (!visible || !canvas || !ctx) return;
    let frame = 0;
    const start = performance.now();
    let previous = start;
    const jumping = destination !== last.current && !reduced;
    last.current = destination;
    function draw(now: number, force = false) {
      if (!canvas || !ctx) return;
      const moving = !paused && !reduced && world !== "papers";
      const flight = jumping ? Math.min(1, (now - start) / 650) : 1;
      if (moving) frame = requestAnimationFrame((t) => draw(t));
      if (!force && now - previous < (flight < 1 ? 15 : 40)) return;
      if (moving) clock.current += (now - previous) / 1000;
      previous = now;
      const t = clock.current;
      const w = canvas.width,
        h = canvas.height;
      const scale =
        world === "papers"
          ? Math.min(w, h) / 930
          : h / (world === "system" ? 750 : world === "arcade" ? 720 : 1320);
      const x =
        world === "system" ? 0.76 : world === "arcade" ? 0.69 : world === "portfolio" ? 0.65 : 0.5;
      ctx.setTransform(scale, 0, 0, scale, w * x, h * 0.5);
      ctx.save();
      if (world === "portfolio")
        scenes.portfolio(ctx, 0.45, t * 0.034 + (1 - (1 - flight) ** 3) * 1.45);
      if (world === "papers") scenes.papers(ctx, 0.425, phase);
      if (world === "system") scenes.system(ctx, 0.58, t * 0.105);
      if (world === "arcade") scenes.arcade(ctx, 0.58, t * 0.76);
      ctx.restore();
    }
    function resize() {
      if (!canvas) return;
      const ratio = Math.min(devicePixelRatio, 2, 2000 / Math.max(1, canvas.clientWidth));
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      cancelAnimationFrame(frame);
      draw(performance.now(), true);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [visible, world, reduced, destination, paused, phase]);
  return <canvas className="world-art" ref={ref} />;
}
