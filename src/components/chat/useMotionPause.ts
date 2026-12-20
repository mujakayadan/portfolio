import { useEffect, useState } from "react";

export interface MotionPauseState {
  reducedMotion: boolean;
  isPageHidden: boolean;
  animate: boolean;
}

export function useMotionPause(): MotionPauseState {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isPageHidden, setIsPageHidden] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let cleanupMedia: (() => void) | undefined;
    if (typeof window.matchMedia === "function") {
      const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      setReducedMotion(mediaQuery.matches);
      const handleMediaChange = (event: MediaQueryListEvent) => {
        setReducedMotion(event.matches);
      };
      if (typeof mediaQuery.addEventListener === "function") {
        mediaQuery.addEventListener("change", handleMediaChange);
        cleanupMedia = () => mediaQuery.removeEventListener("change", handleMediaChange);
      }
    }

    const syncVisibility = () => {
      setIsPageHidden(document.hidden);
    };
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);

    return () => {
      cleanupMedia?.();
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  return {
    reducedMotion,
    isPageHidden,
    animate: !reducedMotion && !isPageHidden,
  };
}
