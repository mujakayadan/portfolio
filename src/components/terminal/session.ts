import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import {
  commands,
  destinations,
  runCommand,
  type TerminalHeroProps,
  type TerminalLine,
} from "./commands";
import { Editor, printable } from "./editor";
import { ansi, guest, sequence } from "./sequence";

const colors = { default: 37, error: 91, cyan: 96, emerald: 92, violet: 95, muted: 90 };
function format(line: TerminalLine) {
  const text = printable(line.text);
  // OSC 8 link targets originate only from the command allowlist or safeHttpUrl.
  const url = line.href && new URL(line.href, window.location.origin).href;
  const body = url ? `\x1b]8;;${url}\x07\x1b[4m${text}\x1b]8;;\x07` : text;
  return ansi(colors[line.tone ?? "default"], body);
}

export function mount(dialog: HTMLDialogElement, profile: () => TerminalHeroProps) {
  function element<T extends HTMLElement>(selector: string) {
    const node = dialog.querySelector<T>(selector);
    if (!node) throw new Error(`Missing terminal element ${selector}`);
    return node;
  }
  const surface = element<HTMLElement>("#console");
  const takeover = element<HTMLButtonElement>("#takeover");
  const leave = element<HTMLButtonElement>("form button");
  const status = element<HTMLElement>(".tty-mode");
  const host = element<HTMLElement>(".tty-host");
  const fontSize = () => (window.innerWidth < 620 ? 13 : window.innerWidth < 980 ? 16 : 19);
  const term = new Terminal({
    allowProposedApi: false,
    scrollback: 1200,
    fontFamily: '"JetBrains Mono", Consolas, "Liberation Mono", monospace',
    fontSize: fontSize(),
    lineHeight: 1.28,
    cursorBlink: true,
    screenReaderMode: true,
    theme: {
      background: "#06090c",
      foreground: "#d2dadc",
      cursor: "#aff3cf",
      brightBlack: "#8494a2",
      brightGreen: "#75e5a9",
      brightRed: "#ff8084",
      brightBlue: "#87aeff",
      brightCyan: "#74dcec",
      brightMagenta: "#c7a7ff",
      brightYellow: "#f8c775",
    },
    linkHandler: {
      activate: (_, target) => {
        const url = new URL(target);
        if (url.origin === location.origin) {
          dialog.close();
          location.assign(url.href);
        } else if (/^https?:$/.test(url.protocol))
          window.open(url.href, "_blank", "noopener,noreferrer");
      },
    },
  });
  const fit = new FitAddon();
  term.loadAddon(fit);
  term.open(surface);
  const editor = new Editor();
  let frame = 0,
    closing = 0,
    running = false,
    started = false,
    alternate = false;

  function redraw() {
    const max = Math.max(4, term.cols - 15);
    const left = Math.max(0, editor.position - max + 1);
    const visible = editor.value.slice(left, left + max);
    const back = visible.length - (editor.position - left);
    term.write(`\r\x1b[2K${guest}${visible}${back > 0 ? `\x1b[${back}D` : ""}`);
  }
  function resize() {
    if (!dialog.open || surface.clientHeight < 40) return;
    term.options.fontSize = fontSize();
    fit.fit();
    if (!running && started) redraw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(surface);

  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(closing);
    delete dialog.dataset.leaving;
    running = false;
  }
  function controls(playing: boolean) {
    takeover.hidden = !playing;
    leave.textContent = playing ? "Esc Skip intro" : "Esc Close";
    host.textContent = playing ? "[0] 0:ssh*" : "[0] 0:sh*";
    status.textContent = playing ? "session replay" : "Tab complete  ·  ↑ history";
  }
  function interrupt() {
    if (!running) return;
    stop();
    controls(false);
    term.writeln("^C");
    term.writeln(ansi(90, "Detached. Type help to explore."));
    redraw();
    term.focus();
  }

  takeover.addEventListener("click", interrupt);
  function close() {
    if (running) {
      term.writeln(`\r\n${ansi(90, "Session detached. Type help to explore.")}`);
      redraw();
    }
    stop();
  }
  dialog.addEventListener("close", close);
  function start(intro: boolean) {
    stop();
    controls(intro);
    running = intro;
    resize();
    dialog.dataset.ready = "true";
    if (!intro) {
      if (!started) {
        term.writeln(ansi(92, "Muja Kayadan") + ansi(90, "  ~/portfolio"));
        term.writeln("Type help for commands. Esc returns to the page.\r\n");
        redraw();
      }
      started = true;
      term.focus();
      return;
    }
    started = true;
    editor.replace("");
    term.reset();
    if (matchMedia("(pointer: fine)").matches) term.focus();
    const script = sequence(profile(), alternate);
    alternate = !alternate;
    const origin = performance.now();
    let index = 0;
    function tick(now: number) {
      const elapsed = now - origin;
      let next = "";
      while (index < script.events.length && script.events[index].at <= elapsed)
        next += script.events[index++].text;
      if (next) term.write(next);
      if (elapsed < script.duration) {
        frame = requestAnimationFrame(tick);
        return;
      }
      dialog.dataset.leaving = "true";
      // Raster wipe, then reveal each piece of the real page at its final position.
      for (const part of document.querySelectorAll<HTMLElement>(
        "#overview .intro > *, #overview .evidence > *",
      )) {
        const offset = part.getBoundingClientRect().top / innerHeight;
        if (offset >= 1) continue;
        part.animate(
          [
            { clipPath: "inset(0 100% 0 0)", filter: "brightness(2)" },
            { clipPath: "inset(-3px)", filter: "brightness(1)" },
          ],
          { delay: 100 + offset * 450, duration: 340, fill: "backwards", easing: "steps(24,end)" },
        );
      }
      closing = window.setTimeout(() => dialog.close(), 530);
    }
    frame = requestAnimationFrame(tick);
  }
  function send() {
    const input = editor.accept();
    const cmd = input.toLowerCase();
    term.write(`\r\x1b[2K${guest}${input}\r\n`);
    if (cmd === "clear") {
      term.clear();
      term.write("\x1b[2J\x1b[H");
    } else if (cmd === "exit" || cmd === "logout") dialog.close();
    else if (cmd === "call") window.dispatchEvent(new Event("muja:call"));
    else if (cmd === "ask" || cmd.startsWith("ask ")) {
      window.dispatchEvent(
        new CustomEvent("muja:call", { detail: { question: input.slice(4).trim() } }),
      );
    } else if (cmd === "hatch") {
      dialog.close();
      window.dispatchEvent(new Event("muja:hatch"));
    } else if (cmd.startsWith("open ") && destinations.includes(cmd.slice(5))) {
      const page = cmd.slice(5);
      dialog.close();
      if (["papers", "system", "arcade"].includes(page)) location.assign(`/${page}`);
      else location.hash = page;
    } else if (cmd) {
      for (const line of runCommand(profile(), input)) term.writeln(format(line));
      if (cmd === "sudo hire muja") {
        dialog.close();
        location.hash = "contact";
      }
    }
    redraw();
  }
  function complete() {
    const options = [
      ...commands,
      ...destinations.map((page) => `open ${page}`),
      ...(profile().content?.projects ?? []).map((p) => `cat ${printable(p.name)}`),
    ];
    const matches = options.filter((value) =>
      value.toLowerCase().startsWith(editor.value.toLowerCase()),
    );
    if (matches.length === 1) editor.replace(matches[0]);
    else if (matches.length) term.write(`\r\n${matches.join("  ")}\r\n`);
    redraw();
  }
  term.onData((data) => {
    if (!dialog.open) return;
    if (data === "\x1b") {
      dialog.close();
      return;
    }
    if (running) {
      interrupt();
      if (data === "\x03" || data === "\r") return;
    }
    if (data === "\r") {
      send();
      return;
    }
    if (data === "\t") {
      complete();
      return;
    }
    if (data === "\x03") {
      term.writeln("^C");
      editor.replace("");
    } else if (data === "\x0c") term.clear();
    else if (data === "\x04" && !editor.value) {
      dialog.close();
      return;
    } else editor.input(data);
    redraw();
  });
  return {
    start,
    dispose() {
      stop();
      observer.disconnect();
      term.dispose();
      takeover.removeEventListener("click", interrupt);
      dialog.removeEventListener("close", close);
    },
  };
}
