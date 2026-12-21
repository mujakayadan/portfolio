import { useEffect, useRef } from "react";
import type { TerminalHeroProps } from "./terminal/commands";

export function TerminalHero(props: TerminalHeroProps) {
  const profile = useRef(props);
  useEffect(() => {
    profile.current = props;
  }, [props]);
  useEffect(() => {
    const dialog = document.querySelector<HTMLDialogElement>("#boot");
    if (!dialog) return;
    let disposed = false;
    let pending: ReturnType<typeof load> | undefined;
    const load = async () => {
      const { mount } = await import("./terminal/session");
      if (!disposed) return mount(dialog, () => profile.current);
    };
    const start = async (intro: boolean) => {
      try {
        pending ??= load();
        const session = await pending;
        if (!disposed && dialog.open) session?.start(intro);
      } catch {
        pending = undefined;
        dialog.close();
      }
    };
    const open = () => {
      if (dialog.open) return;
      dialog.showModal();
      void start(false);
    };
    const replay = () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        open();
        return;
      }
      dialog.showModal();
      void start(true);
    };
    const close = () => dialog.close();
    const keys = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.code === "Backquote") {
        e.preventDefault();
        if (dialog.open) close();
        else open();
      }
    };
    if (dialog.open) void start(true);
    window.addEventListener("keydown", keys);
    window.addEventListener("muja:terminal", open);
    window.addEventListener("muja:boot", replay);
    window.addEventListener("muja:call", close);
    window.addEventListener("pagehide", close);
    return () => {
      disposed = true;
      window.removeEventListener("keydown", keys);
      window.removeEventListener("muja:terminal", open);
      window.removeEventListener("muja:boot", replay);
      window.removeEventListener("muja:call", close);
      window.removeEventListener("pagehide", close);
      void pending?.then((s) => s?.dispose());
    };
  }, []);
  return null;
}
