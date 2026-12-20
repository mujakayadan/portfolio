import { type FormEvent, type KeyboardEvent, useRef, useState } from "react";
import type { ScifiVisualMode } from "./ScifiCanvas";

export interface TerminalHeroProps {
  fullName: string;
  headline: string;
  summary: string;
  github: string;
  linkedin: string;
  paperCount: number;
  avatarSrc: string;
  onVisualModeChange?: (mode: ScifiVisualMode) => void;
}

interface TerminalEntry {
  id: number;
  command: string;
  lines: Array<{
    text: string;
    tone?: "default" | "cyan" | "violet" | "emerald" | "muted" | "error";
    href?: string;
  }>;
}

const QUICK_COMMANDS = [
  "help",
  "whoami",
  "papers",
  "dijkstra",
  "bst",
  "arcade",
  "stack",
  "clear",
] as const;

type QuickCommand = (typeof QUICK_COMMANDS)[number];

export const TerminalHero = ({
  fullName,
  headline,
  summary,
  github,
  linkedin,
  paperCount,
  avatarSrc,
  onVisualModeChange,
}: TerminalHeroProps) => {
  const [inputValue, setInputValue] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const nextIdRef = useRef(2);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const outputRef = useRef<HTMLDivElement | null>(null);

  const [entries, setEntries] = useState<TerminalEntry[]>([
    {
      id: 1,
      command: "boot --profile=engineer",
      lines: [
        {
          text: `SYS_READY // ${fullName} — ${paperCount} indexed publications online.`,
          tone: "emerald",
        },
        {
          text: "Type 'help' or click a command chip below to inspect systems, graphs, or launch the CS Arcade.",
          tone: "muted",
        },
      ],
    },
  ]);

  const executeCommand = (rawCommand: string) => {
    const trimmed = rawCommand.trim();
    if (!trimmed) return;

    const cmd = trimmed.toLowerCase();
    setHistory((prev) => [trimmed, ...prev.slice(0, 24)]);
    setHistoryCursor(-1);
    setInputValue("");

    if (cmd === "clear") {
      setEntries([]);
      return;
    }

    let lines: TerminalEntry["lines"];

    switch (cmd as QuickCommand) {
      case "help":
        lines = [
          { text: "AVAILABLE COMMANDS:", tone: "cyan" },
          { text: "  whoami    — engineer profile, focus areas & direct links" },
          { text: "  papers    — inspect indexed research papers & technical notes" },
          { text: "  dijkstra  — run shortest-path relaxation trace (O((V+E) log V))" },
          { text: "  bst       — render balanced BST & traversal telemetry" },
          { text: "  arcade    — launch Beat Dijkstra, BST Lab & Benchmark Muja" },
          { text: "  stack     — production ML, systems & formal verification stack" },
          { text: "  clear     — reset terminal buffer", tone: "muted" },
        ];
        break;

      case "whoami":
        lines = [
          { text: `USER     :: ${fullName}`, tone: "cyan" },
          { text: `ROLE     :: ${headline}`, tone: "violet" },
          { text: `SUMMARY  :: ${summary}` },
          { text: `GITHUB   :: ${github}`, tone: "emerald", href: github },
          { text: `LINKEDIN :: ${linkedin}`, tone: "emerald", href: linkedin },
        ];
        break;

      case "papers":
        lines = [
          {
            text: `ARCHIVE  :: ${paperCount} research papers & empirical engineering benchmarks indexed.`,
            tone: "cyan",
          },
          {
            text: "TOPICS   :: Genomic Transformers, 5D/11D Static Foliation (Lean 4), Edge Perception, RF Harvesting.",
          },
          {
            text: "-> Open full archive at /papers",
            tone: "emerald",
            href: "/papers",
          },
        ];
        break;

      case "dijkstra":
        onVisualModeChange?.("dijkstra");
        lines = [
          { text: "[DIJKSTRA] Relaxing weighted graph G=(V,E) from S -> T...", tone: "cyan" },
          { text: "  step 01: pop(S, d=0)   -> relax(S->v2: 4), relax(S->v3: 6)", tone: "violet" },
          {
            text: "  step 02: pop(v2, d=4)  -> relax(v2->v7: 9), relax(v2->v5: 11)",
            tone: "violet",
          },
          { text: "  step 03: pop(v7, d=9)  -> relax(v7->v12: 15)", tone: "violet" },
          { text: "  step 04: pop(v12, d=15)-> relax(v12->T: 19) [OPTIMAL LOCK]", tone: "emerald" },
          { text: "  complexity: O((|V| + |E|) log |V|) with binary min-heap.", tone: "muted" },
          { text: "-> Play interactive 'Beat Dijkstra' in /arcade", tone: "cyan", href: "/arcade" },
        ];
        break;

      case "bst":
        onVisualModeChange?.("bst");
        lines = [
          { text: "[BST_LAB] Balanced Binary Search Tree (h=2, |BF|<=1):", tone: "emerald" },
          { text: "           [42]" },
          { text: "          /    \\" },
          { text: "       [23]    [67]" },
          { text: "       /  \\    /  \\" },
          { text: "     [11][31][53][89]" },
          { text: "  in-order : 11 -> 23 -> 31 -> 42 -> 53 -> 67 -> 89", tone: "cyan" },
          { text: "  bfs      : 42 -> 23 -> 67 -> 11 -> 31 -> 53 -> 89", tone: "violet" },
          { text: "-> Mutate & traverse live in /arcade", tone: "emerald", href: "/arcade" },
        ];
        break;

      case "arcade":
        onVisualModeChange?.("tsp");
        lines = [
          { text: "[CS_ARCADE] 3 interactive modules ready:", tone: "cyan" },
          { text: "  01. Beat Dijkstra — race optimal shortest-path relaxations" },
          { text: "  02. BST Lab       — insert, delete, rebalance & animate traversals" },
          { text: "  03. Benchmark Muja— timed 6-question engineering trivia" },
          { text: "-> Jump to #arcade on this page", tone: "emerald", href: "#arcade" },
          { text: "-> Open standalone /arcade", tone: "violet", href: "/arcade" },
        ];
        break;

      case "stack":
        lines = [
          {
            text: "ML / AI  :: PyTorch, Transformers, YOLOv8, ByteTrack, CUDA, Scikit-Learn",
            tone: "cyan",
          },
          {
            text: "SYSTEMS  :: Python, TypeScript, C++, Rust, Distributed Microservices",
            tone: "violet",
          },
          {
            text: "WEB      :: Astro 7, React 19, Tailwind CSS 4, Canvas2D, KaTeX",
            tone: "emerald",
          },
          {
            text: "FORMAL   :: Lean 4, LaTeX AST pipelines, AWS CloudFront / S3 / CI",
            tone: "muted",
          },
        ];
        break;

      default:
        lines = [
          {
            text: `command not found: '${trimmed}'. Type 'help' for available commands.`,
            tone: "error",
          },
        ];
        break;
    }

    const id = nextIdRef.current++;
    setEntries((prev) => [...prev.slice(-7), { id, command: trimmed, lines }]);

    requestAnimationFrame(() => {
      if (outputRef.current) {
        outputRef.current.scrollTop = outputRef.current.scrollHeight;
      }
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    executeCommand(inputValue);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowUp" && history.length > 0) {
      event.preventDefault();
      const nextCursor = Math.min(historyCursor + 1, history.length - 1);
      setHistoryCursor(nextCursor);
      setInputValue(history[nextCursor] ?? "");
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (historyCursor <= 0) {
        setHistoryCursor(-1);
        setInputValue("");
      } else {
        const nextCursor = historyCursor - 1;
        setHistoryCursor(nextCursor);
        setInputValue(history[nextCursor] ?? "");
      }
    }
  };

  const toneClass = (tone: TerminalEntry["lines"][number]["tone"]) => {
    switch (tone) {
      case "cyan":
        return "text-[#00E5FF]";
      case "violet":
        return "text-[#A78BFA]";
      case "emerald":
        return "text-[#10B981]";
      case "error":
        return "text-rose-400";
      case "muted":
        return "text-slate-400";
      default:
        return "text-slate-200";
    }
  };

  return (
    <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-14 sm:pb-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left column: Engineer identity & direct channels */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full border border-[#00E5FF]/30 bg-[#0B1120]/80 backdrop-blur-sm font-mono text-[11px] tracking-wider text-[#00E5FF]">
            <span className="w-2 h-2 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981]" />
            <span>{"NODE_ONLINE // ML & SYSTEMS ENGINEER"}</span>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <div className="absolute -inset-0.5 rounded-full bg-gradient-to-tr from-[#00E5FF] via-[#8B5CF6] to-[#10B981] opacity-75 blur-[2px]" />
              <img
                src={avatarSrc}
                alt={fullName}
                width={76}
                height={76}
                className="relative w-16 h-16 sm:w-[76px] sm:h-[76px] rounded-full object-cover border border-[#070B14] bg-[#0B1120]"
              />
            </div>
            <div>
              <h1 className="font-serif text-3xl sm:text-5xl font-semibold tracking-tight text-slate-50 leading-[1.08]">
                {fullName}
              </h1>
              <p className="mt-1.5 font-mono text-xs sm:text-sm text-[#00E5FF] tracking-wide">
                {headline}
              </p>
            </div>
          </div>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">{summary}</p>

          {/* Compact telemetry strip */}
          <div className="grid grid-cols-3 gap-3 max-w-md pt-1">
            <div className="rounded-lg border border-slate-800/90 bg-[#0B1120]/75 backdrop-blur-sm px-3 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Papers
              </div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-[#00E5FF]">
                {paperCount}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800/90 bg-[#0B1120]/75 backdrop-blur-sm px-3 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Runtime
              </div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-[#10B981]">60fps</div>
            </div>
            <div className="rounded-lg border border-slate-800/90 bg-[#0B1120]/75 backdrop-blur-sm px-3 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Mode
              </div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-[#A78BFA]">CLI+LAB</div>
            </div>
          </div>

          {/* Primary actions */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="/papers"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#00E5FF] text-[#070B14] font-mono text-xs font-semibold tracking-wide hover:bg-[#38EDFF] transition-colors shadow-[0_0_20px_rgba(0,229,255,0.22)]"
            >
              <span>READ_PAPERS ({paperCount})</span>
            </a>
            <a
              href="/arcade"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#8B5CF6]/60 bg-[#8B5CF6]/15 text-slate-100 font-mono text-xs font-semibold tracking-wide hover:bg-[#8B5CF6]/25 transition-colors"
            >
              <span>LAUNCH_ARCADE</span>
            </a>
            <a
              href={github}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700/80 bg-[#0B1120]/80 text-slate-200 font-mono text-xs hover:border-[#00E5FF]/50 hover:text-[#00E5FF] transition-colors"
            >
              GitHub
            </a>
            <a
              href={linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700/80 bg-[#0B1120]/80 text-slate-200 font-mono text-xs hover:border-[#00E5FF]/50 hover:text-[#00E5FF] transition-colors"
            >
              LinkedIn
            </a>
          </div>
        </div>

        {/* Right column: Interactive Sci-Fi CS Terminal */}
        <div className="lg:col-span-6">
          <div className="rounded-xl border border-[#00E5FF]/25 bg-[#0B1120]/85 backdrop-blur-md shadow-[0_20px_60px_rgba(0,0,0,0.6),0_0_0_1px_rgba(139,92,246,0.12)] overflow-hidden">
            {/* Terminal window chrome */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800/90 bg-[#070B14]/80">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]/80" />
                <span className="ml-2 font-mono text-[11px] text-slate-400">
                  muja@obsidian-core:~
                </span>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#00E5FF]/80">
                {"zsh // interactive"}
              </span>
            </div>

            {/* Output log */}
            <div
              ref={outputRef}
              aria-live="polite"
              className="h-60 sm:h-64 overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed space-y-3 scifi-scrollbar"
            >
              {entries.length === 0 ? (
                <p className="text-slate-500">
                  Buffer cleared. Type <span className="text-[#00E5FF]">help</span> to list
                  commands.
                </p>
              ) : (
                entries.map((entry) => (
                  <div key={entry.id} className="space-y-1">
                    <div className="flex items-center gap-2 text-slate-400">
                      <span className="text-[#10B981]">$</span>
                      <span className="text-slate-100">{entry.command}</span>
                    </div>
                    <div className="pl-4 space-y-0.5 whitespace-pre-wrap">
                      {entry.lines.map((line) => {
                        const lineKey = `${entry.id}-${line.text}-${line.href ?? ""}`;
                        return line.href ? (
                          <div key={lineKey}>
                            <a
                              href={line.href}
                              target={line.href.startsWith("http") ? "_blank" : undefined}
                              rel={line.href.startsWith("http") ? "noopener noreferrer" : undefined}
                              className={`${toneClass(line.tone)} underline decoration-current/40 underline-offset-2 hover:decoration-current`}
                            >
                              {line.text}
                            </a>
                          </div>
                        ) : (
                          <div key={lineKey} className={toneClass(line.tone)}>
                            {line.text}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Quick-action command chips */}
            <div className="px-4 py-2 border-t border-slate-800/80 bg-[#070B14]/60 flex flex-wrap gap-1.5">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => {
                    executeCommand(cmd);
                    inputRef.current?.focus();
                  }}
                  className="px-2 py-0.5 rounded border border-slate-700/80 bg-[#0B1120] font-mono text-[11px] text-slate-300 hover:border-[#00E5FF]/60 hover:text-[#00E5FF] transition-colors cursor-pointer"
                >
                  {cmd}
                </button>
              ))}
            </div>

            {/* Interactive CLI prompt */}
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 px-4 py-2.5 border-t border-slate-800/90 bg-[#070B14]/90"
            >
              <label htmlFor="terminal-hero-input" className="sr-only">
                Interactive terminal command
              </label>
              <span className="font-mono text-xs text-[#10B981] select-none">&gt;_</span>
              <input
                ref={inputRef}
                id="terminal-hero-input"
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="type 'help', 'dijkstra', 'bst', 'arcade'..."
                autoComplete="off"
                spellCheck={false}
                className="flex-1 bg-transparent font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded bg-[#00E5FF]/15 border border-[#00E5FF]/40 font-mono text-[11px] text-[#00E5FF] hover:bg-[#00E5FF]/25 transition-colors cursor-pointer"
              >
                RUN
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
