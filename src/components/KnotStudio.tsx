import { useEffect, useRef, useState } from "react";
import { useIsActiveViewport, usePrefersReducedMotion } from "../lib/motion";

const { sin, cos, PI } = Math;

const shapes = ["Trefoil knot", "Figure eight", "Cinquefoil"].map((name, index) => {
  const frequency = [3, 4, 5][index];
  const path = Array.from({ length: 360 }, (_, step) => {
    const t = (step * PI) / 180;
    return {
      x: cos(2 * t),
      y: sin(2 * t),
      z: 99 * sin(index === 1 ? 3 * t : frequency * t),
      u: cos(frequency * t),
      v: sin(frequency * t),
    };
  });
  return { name, path };
});

// Rotate the ribbon around its centerline before projecting it into the canvas.
function draw(ctx: CanvasRenderingContext2D, shape: number, phase: number, tilt: number) {
  const size = ctx.canvas.width;
  ctx.clearRect(0, 0, size, size);
  ctx.setTransform(size / 715, 0, 0, size / 715, size / 2, size * 0.4);
  const ink = ctx.createLinearGradient(-210, -150, 195, 155);
  ink.addColorStop(0, "#80ffe2");
  ink.addColorStop(0.34, "#27eaff");
  ink.addColorStop(0.67, "#5382ff");
  ink.addColorStop(1, "#c384ff");
  ctx.strokeStyle = ink;
  ctx.globalCompositeOperation = "lighter";
  const angle = 0.38 + tilt + 0.22 * sin(phase);
  const a = cos(angle),
    b = sin(angle);
  const spin = 0.28 + 0.25 * cos(phase * 0.8);
  const c = cos(spin),
    d = sin(spin);
  const strands = 84;
  const path = shapes[shape].path;
  for (let i = 0; i < strands; i++) {
    const u = i / (strands - 1);
    const w = u * 2 - 1;
    ctx.globalAlpha = 0.32 + 0.35 * w * w;
    ctx.lineWidth = i % 14 === 0 ? 1.45 : 0.82;
    ctx.beginPath();
    const side = w * 57 * cos(phase);
    const depth = w * 57 * sin(phase);
    for (const point of path) {
      const r = 144 + (61 + side) * point.u - depth * point.v;
      const x = r * point.x;
      const y = r * point.y;
      const z = point.z + side * point.v + depth * point.u;
      const h = y * a - z * b;
      const scale = 1 + (y * b + z * a) * 0.00085;
      ctx.lineTo((x * c - h * d) * scale, (x * d + h * c) * scale);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.resetTransform();
}

export function KnotStudio() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useIsActiveViewport(canvas);
  const reduced = usePrefersReducedMotion();
  const [shape, setShape] = useState(0);
  const [paused, setPaused] = useState(false);
  const phase = useRef(0.65);
  const tilt = useRef(0);
  const moving = active && !paused && !reduced;
  useEffect(() => {
    const element = canvas.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const ctx = element.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    let previous = 0;
    const paint = () => draw(ctx, shape, phase.current, tilt.current);
    const resize = () => {
      element.width = Math.min(1440, Math.round(element.clientWidth * window.devicePixelRatio));
      element.height = Math.round(element.width * 0.8);
      paint();
    };
    function animate(time: number) {
      if (time - previous >= 33) {
        phase.current += Math.min(time - previous, 60) * 0.00035;
        previous = time;
        paint();
      }
      frame = requestAnimationFrame(animate);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    if (moving) frame = requestAnimationFrame(animate);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [shape, moving]);
  return (
    <figure className="knot">
      <canvas
        width="640"
        height="512"
        ref={canvas}
        aria-label={shapes[shape].name}
        role="img"
        onPointerMove={(event) => {
          if (!moving || event.pointerType !== "mouse") return;
          const bounds = event.currentTarget.getBoundingClientRect();
          tilt.current = ((event.clientY - bounds.top) / bounds.height - 0.5) * 0.68;
        }}
      />
      <figcaption>
        <button
          type="button"
          aria-label="Previous shape"
          onClick={() => setShape((shape + shapes.length - 1) % shapes.length)}
        >
          ←
        </button>
        <span aria-live="polite">
          <b>0{shape + 1}</b> / 03 &nbsp; {shapes[shape].name}
        </span>
        <button
          type="button"
          aria-label="Next shape"
          onClick={() => setShape((shape + 1) % shapes.length)}
        >
          →
        </button>
        {!reduced && (
          <button
            type="button"
            aria-label={paused ? "Play animation" : "Pause animation"}
            onClick={() => setPaused(!paused)}
          >
            {paused ? "▶" : "Ⅱ"}
          </button>
        )}
      </figcaption>
    </figure>
  );
}
