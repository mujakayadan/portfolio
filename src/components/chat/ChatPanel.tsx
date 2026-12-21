import { type FormEvent, type KeyboardEvent, useCallback, useEffect, useRef } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import type { ActivitySite } from "../../services/activityLogger";
import { CallWaveform } from "./CallWaveform";
import type { ChatMessage } from "./types";
import { prompts } from "./types";
import { useSpeechInput } from "./useSpeechInput";

const ALLOWED_PROTOCOLS = new Set(["https:", "http:", "mailto:"]);

function sanitizeMarkdownUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
      return "";
    }
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return ALLOWED_PROTOCOLS.has(parsed.protocol) ? parsed.href : "";
  } catch {
    return "";
  }
}

const MARKDOWN_COMPONENTS: Components = {
  a: ({ href, children, ...props }) => {
    if (!href) {
      return <span>{children}</span>;
    }
    return (
      <a
        {...props}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2"
      >
        {children}
      </a>
    );
  },
};

interface ChatPanelProps {
  site: ActivitySite;
  animate: boolean;
  messages: ChatMessage[];
  input: string;
  isLoading: boolean;
  onInputChange: (value: string) => void;
  onSubmit: () => void;
  onReplayGreeting: () => void;
  onHangUp: () => void;
}

export function ChatPanel({
  site,
  animate,
  messages,
  input,
  isLoading,
  onInputChange,
  onSubmit,
  onReplayGreeting,
  onHangUp,
}: ChatPanelProps) {
  const isBlog = site === "blog";
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef(input);

  useEffect(() => {
    inputRef.current = input;
  }, [input]);

  const handleTranscript = useCallback(
    (transcript: string) => {
      const current = inputRef.current.trim();
      onInputChange(current ? `${current} ${transcript}` : transcript);
    },
    [onInputChange],
  );

  const speech = useSpeechInput(handleTranscript);

  useEffect(() => {
    if (messages.length > 0 || isLoading) {
      endRef.current?.scrollIntoView({ behavior: animate ? "smooth" : "auto" });
    }
  }, [messages.length, isLoading, animate]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (speech.isListening) {
      speech.stopListening();
    }
    onSubmit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (speech.isListening) {
        speech.stopListening();
      }
      onSubmit();
    }
  };

  return (
    <section
      aria-label="AI Assistant Chat"
      className={`muja-panel-enter mb-3 flex h-[500px] w-[min(92vw,390px)] flex-col overflow-hidden rounded-2xl border shadow-2xl ${
        isBlog
          ? "bg-white border-[#E5E3DC]"
          : "bg-[#0B1120] border-[#00E5FF]/35 shadow-[0_0_40px_rgba(0,229,255,0.14)]"
      }`}
    >
      <header
        className={`flex items-center justify-between gap-2 px-4 py-3 ${
          isBlog
            ? "bg-[#141413] text-[#FAF9F6]"
            : "bg-[#070B14] border-b border-slate-800 text-slate-100"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <CallWaveform active={isLoading || speech.isListening} animate={animate} site={site} />
          <div className="min-w-0">
            <p className="truncate font-mono text-xs font-semibold text-white">muja.agent</p>
            <p className={`text-[10px] ${isBlog ? "text-[#FAF9F6]/70" : "text-slate-400"}`}>
              {isLoading ? "Reading profile…" : speech.isListening ? "Listening…" : "Line open"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onReplayGreeting}
            aria-label="Join video call"
            title="Join video call"
            className="rounded-lg border border-white/15 px-2 py-1 text-[10px] font-mono text-white/80 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            Video
          </button>
          <button
            type="button"
            onClick={onHangUp}
            aria-label="Hang up"
            className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 cursor-pointer"
          >
            Hang Up
          </button>
        </div>
      </header>

      <div
        className={`flex-1 space-y-3 overflow-y-auto p-4 ${
          isBlog ? "bg-[#FAF9F6]" : "bg-[#070B14]/70"
        }`}
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                msg.role === "user"
                  ? isBlog
                    ? "bg-[#141413] text-[#FAF9F6]"
                    : "bg-[#00E5FF] text-[#070B14] font-medium"
                  : msg.isError
                    ? isBlog
                      ? "bg-rose-50 border border-rose-200 text-rose-900"
                      : "bg-rose-950/60 border border-rose-500/40 text-rose-200"
                    : isBlog
                      ? "bg-white border border-[#E5E3DC] text-[#141413]"
                      : "bg-[#0E172B] border border-slate-700/80 text-slate-100"
              }`}
            >
              <ReactMarkdown urlTransform={sanitizeMarkdownUrl} components={MARKDOWN_COMPONENTS}>
                {msg.content}
              </ReactMarkdown>
            </div>
          </div>
        ))}
        {messages.length === 1 && (
          <div className="flex flex-wrap gap-2">
            {prompts.map(([label, prompt]) => (
              <button
                key={label}
                type="button"
                className="border border-current/25 rounded-md px-2 py-1 cursor-pointer text-xs"
                onClick={() => onInputChange(prompt)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {isLoading && (
          <div role="status" aria-label="Reading YARBA profile" className="font-mono text-xs">
            Checking Muja’s YARBA profile…
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className={`border-t p-3 ${
          isBlog ? "bg-white border-[#E5E3DC]" : "bg-[#0B1120] border-slate-800"
        }`}
      >
        {speech.error && (
          <p role="alert" className="mb-1.5 text-[11px] text-rose-500">
            {speech.error}
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(event) => onInputChange(event.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder="Ask about Muja…"
            aria-label="Chat message"
            className={`flex-1 resize-none rounded-lg border px-3 py-2 text-sm focus:outline-none ${
              isBlog
                ? "border-[#E5E3DC] bg-white text-[#141413] placeholder:text-[#5C5C58]/70 focus:border-[#1D4ED8]"
                : "border-slate-700 bg-[#070B14] text-slate-100 placeholder:text-slate-500 focus:border-[#00E5FF]"
            }`}
          />

          {speech.isSupported && (
            <button
              type="button"
              onClick={speech.toggleListening}
              aria-label={speech.isListening ? "Stop voice input" : "Push to talk"}
              aria-pressed={speech.isListening}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                speech.isListening
                  ? "border-rose-500 bg-rose-500/20 text-rose-300"
                  : isBlog
                    ? "border-[#E5E3DC] bg-[#FAF9F6] text-[#141413] hover:border-[#1D4ED8]"
                    : "border-slate-700 bg-[#070B14] text-[#00E5FF] hover:border-[#00E5FF]"
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z"
                />
              </svg>
            </button>
          )}

          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className={`h-9 rounded-lg px-3.5 text-xs font-semibold transition-colors disabled:opacity-40 cursor-pointer ${
              isBlog
                ? "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
                : "bg-[#00E5FF] text-[#070B14] hover:bg-[#38EDFF]"
            }`}
          >
            Send
          </button>
        </div>
      </form>
    </section>
  );
}
