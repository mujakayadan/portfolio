import { useEffect, useRef, useState } from "react";
import { useDocumentVisible, useReducedMotion } from "./useReducedMotion";

export const ProbeReticle = () => {
  const reducedMotion = useReducedMotion();
  const docVisible = useDocumentVisible();
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const coordRef = useRef<HTMLSpanElement | null>(null);
  const [enabled, setEnabled] = useState<boolean>(false);
  const [visible, setVisible] = useState<boolean>(false);

  useEffect(() => {
    if (reducedMotion || !docVisible || typeof window === "undefined") {
      setEnabled(false);
      return;
    }
    const finePointer =
      typeof window.matchMedia === "function" && window.matchMedia("(pointer: fine)").matches;
    setEnabled(finePointer);
  }, [docVisible, reducedMotion]);

  useEffect(() => {
    if (!enabled) return;

    let rafId = 0;
    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let hoveringInteractive = false;

    const updateDom = () => {
      const el = reticleRef.current;
      if (el) {
        el.style.transform = `translate3d(${currentX}px, ${currentY}px, 0)`;
        el.dataset.active = hoveringInteractive ? "true" : "false";
      }
      if (coordRef.current) {
        coordRef.current.textContent = `${Math.round(currentX)}:${Math.round(currentY)}`;
      }
    };

    const tick = () => {
      currentX += (targetX - currentX) * 0.24;
      currentY += (targetY - currentY) * 0.24;
      updateDom();

      if (Math.abs(targetX - currentX) > 0.3 || Math.abs(targetY - currentY) > 0.3) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      targetX = event.clientX;
      targetY = event.clientY;
      const target = event.target instanceof Element ? event.target : null;
      hoveringInteractive = Boolean(target?.closest("a, button, input, textarea, [role='button']"));
      setVisible(true);
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerLeave = () => {
      setVisible(false);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [enabled]);

  if (!enabled) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 hidden overflow-hidden lg:block"
    >
      <div
        ref={reticleRef}
        data-active="false"
        className={`absolute left-0 top-0 -ml-3.5 -mt-3.5 flex items-center gap-1.5 transition-opacity duration-200 ${
          visible ? "opacity-100" : "opacity-0"
        }`}
      >
        <div className="relative flex h-7 w-7 items-center justify-center rounded-full border border-[#00E5FF]/35">
          <span className="h-1 w-1 rounded-full bg-[#00E5FF]/70" />
          <span className="absolute -left-1 top-1/2 h-px w-1.5 -translate-y-1/2 bg-[#00E5FF]/45" />
          <span className="absolute -right-1 top-1/2 h-px w-1.5 -translate-y-1/2 bg-[#00E5FF]/45" />
          <span className="absolute left-1/2 -top-1 h-1.5 w-px -translate-x-1/2 bg-[#00E5FF]/45" />
          <span className="absolute -bottom-1 left-1/2 h-1.5 w-px -translate-x-1/2 bg-[#00E5FF]/45" />
        </div>
        <span
          ref={coordRef}
          className="rounded bg-[#070B14]/70 px-1 py-px font-mono text-[8.5px] tabular-nums text-[#00E5FF]/65"
        >
          0:0
        </span>
      </div>
    </div>
  );
};
