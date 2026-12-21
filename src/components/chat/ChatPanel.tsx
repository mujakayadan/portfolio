import { type KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import type { ActivitySite } from "../../services/activityLogger";
import { CallWaveform } from "./CallWaveform";
import { Icon } from "./Icon";
import type { ChatMessage } from "./types";
import "../../styles/console.css";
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
  left: boolean;
  onDock: () => void;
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

const shortcuts = [
  {
    name: "/work",
    label: "Experience and outcomes",
    prompt: "Where has Muja worked and what measurable results did he deliver?",
  },
  {
    name: "/projects",
    label: "Explore the builds",
    prompt: "Which of Muja’s projects are worth exploring? Include links and technical tradeoffs.",
  },
  {
    name: "/research",
    label: "Papers and experiments",
    prompt: "What has Muja published? Walk me through one experiment and its results.",
  },
  { name: "/fit", label: "Match a role", prompt: "How does Muja’s experience fit this role? " },
  { name: "/life", label: "Beyond work", prompt: "What does Muja enjoy outside of work?" },
  { name: "/video", label: "Join video call", prompt: "" },
];

function CopyReply({ text }: { text: string }) {
  const [status, setStatus] = useState("Copy reply");
  return (
    <button
      type="button"
      aria-label={status}
      title={status}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setStatus("Copied");
        } catch {
          setStatus("Copy failed");
        }
      }}
    >
      {status === "Copy failed" ? (
        "Select text to copy"
      ) : (
        <Icon name={status === "Copied" ? "check" : "copy"} />
      )}
    </button>
  );
}

export function ChatPanel({
  left,
  onDock,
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
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const inputRef = useRef(input);
  const draft = useRef("");
  const [item, setItem] = useState(0);
  const [back, setBack] = useState(0);
  const palette = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);
  const previous = messages.filter((m) => m.role === "user").reverse();
  const commands = input.startsWith("/") && !input.includes(" ");
  const options = commands ? shortcuts.filter((c) => c.name.startsWith(input.toLowerCase())) : [];
  const active = options[item] ?? options[0];
  useEffect(() => {
    if (active)
      palette.current
        ?.querySelector<HTMLElement>("[data-active=true]")
        ?.scrollIntoView?.({ block: "nearest" });
  }, [active]);

  useEffect(() => {
    inputRef.current = input;
    if (field.current) {
      const pinned =
        log.current &&
        log.current.scrollHeight - log.current.clientHeight - log.current.scrollTop < 10;
      field.current.style.height = "auto";
      field.current.style.height = `${Math.min(115, field.current.scrollHeight)}px`;
      if (pinned && log.current) log.current.scrollTop = log.current.scrollHeight;
    }
  }, [input]);
  const handleTranscript = useCallback(
    (text: string) => {
      const current = inputRef.current.trim();
      onInputChange([current, text].filter(Boolean).join(" "));
    },
    [onInputChange],
  );
  const speech = useSpeechInput(handleTranscript);

  useEffect(() => {
    field.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (log.current && (messages.length || isLoading))
      log.current.scrollTop = log.current.scrollHeight;
  }, [messages.length, isLoading]);

  const change = (next: string) => {
    setBack(0);
    setItem(0);
    onInputChange(next);
  };
  const choose = (command: (typeof shortcuts)[number]) => {
    draft.current = "";
    change(command.prompt);
    if (command.name === "/video") onReplayGreeting();
    else field.current?.focus({ preventScroll: true });
  };
  const submit = () => {
    if (isLoading || !input.trim()) return;
    if (speech.isListening) speech.stopListening();
    if (commands) {
      if (active) choose(active);
      return;
    }
    setBack(0);
    onSubmit();
    field.current?.focus({ preventScroll: true });
  };
  const keyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (commands && e.key === "Escape") {
      e.preventDefault();
      change(draft.current);
      draft.current = "";
      return;
    }
    if ((e.key === "Enter" && !e.shiftKey) || (e.key === "Tab" && !e.shiftKey && active)) {
      e.preventDefault();
      submit();
      return;
    }
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    const delta = e.key === "ArrowUp" ? -1 : 1;
    if (options.length) {
      e.preventDefault();
      setItem((item + delta + options.length) % options.length);
    } else if ((!input || back) && previous.length) {
      e.preventDefault();
      const index = Math.min(previous.length, Math.max(0, back - delta));
      setBack(index);
      onInputChange(previous[index - 1]?.content ?? "");
    }
  };
  return (
    <section
      className="console-panel muja-panel-enter"
      data-wide={wide}
      aria-label="AI Assistant Chat"
    >
      <header>
        <Icon name="terminal" />
        <strong>muja.agent</strong>
        <button
          type="button"
          onClick={onReplayGreeting}
          title="Join video call"
          aria-label="Join video call"
        >
          <Icon name="video" />
          Video
        </button>
        <button
          type="button"
          className="dock-switch"
          onClick={onDock}
          aria-label={left ? "Move right" : "Move left"}
          title={left ? "Move right" : "Move left"}
        >
          <Icon name="dock" />
        </button>
        <button
          type="button"
          className="console-resize"
          onClick={() => setWide(!wide)}
          aria-label={wide ? "Restore console" : "Expand console"}
          title={wide ? "Restore console" : "Expand console"}
        >
          <Icon name={wide ? "min" : "max"} />
        </button>
        <button type="button" title="Close chat" aria-label="Hang up" onClick={onHangUp}>
          <Icon name="close" />
        </button>
      </header>
      <div className="workspace">
        <span>~/muja</span> / {site === "blog" ? "research" : "portfolio"}
        <span>YARBA profile</span>
      </div>
      <div className="console-log" role="log" aria-label="Conversation" ref={log}>
        {messages.map((msg) => (
          <div key={msg.id} className="turn" data-role={msg.isError ? "error" : msg.role}>
            <div className="byline">
              <b>{msg.role === "user" ? "› you" : msg.isError ? "! error" : "◆ muja.agent"}</b>
              {msg.role === "assistant" && !msg.isError && msg.id !== "initial-greeting" && (
                <CopyReply text={msg.content} />
              )}
            </div>
            {msg.role === "user" ? (
              <p className="user-text">{msg.content}</p>
            ) : (
              <ReactMarkdown urlTransform={sanitizeMarkdownUrl} components={MARKDOWN_COMPONENTS}>
                {msg.content}
              </ReactMarkdown>
            )}
          </div>
        ))}
        {messages.length === 1 && !input && (
          <div className="shortcuts">
            {shortcuts.slice(0, 5).map((c) => (
              <button key={c.name} type="button" onClick={() => choose(c)}>
                <code>{c.name}</code>
                {c.label}
                <span>↵</span>
              </button>
            ))}
          </div>
        )}
        {isLoading && (
          <div role="status" aria-label="Reading YARBA profile" className="reading">
            <CallWaveform active animate={animate} site={site} />
            Reading Muja’s YARBA profile…
          </div>
        )}
      </div>
      {commands && (
        <div className="shortcuts palette" ref={palette}>
          {options.map((c) => (
            <button key={c.name} type="button" data-active={active === c} onClick={() => choose(c)}>
              <code>{c.name}</code>
              {c.label}
              <span>↵</span>
            </button>
          ))}
          {!active && <p>No command found. Press Esc to cancel.</p>}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {speech.error && <p role="alert">{speech.error}</p>}
        <div className="prompt-line">
          <b aria-hidden="true">›</b>
          <textarea
            ref={field}
            value={input}
            onKeyDown={keyDown}
            onChange={(e) => change(e.target.value)}
            rows={1}
            aria-label="Chat message"
            placeholder={speech.isListening ? "Listening…" : "Ask Muja…"}
          />
          {speech.isSupported && (
            <button
              type="button"
              title="Voice input"
              onClick={speech.toggleListening}
              aria-pressed={speech.isListening}
              aria-label={speech.isListening ? "Stop voice input" : "Push to talk"}
            >
              <Icon name={speech.isListening ? "stop" : "mic"} />
            </button>
          )}
          <button
            type="submit"
            disabled={!input.trim() || isLoading || (commands && !active)}
            aria-label="Send"
          >
            <Icon name="send" />
          </button>
        </div>
        <div className="console-hints">
          {commands ? "↑↓ select · Enter choose · Esc cancel" : "Enter send · Shift+Enter newline"}
          <button
            type="button"
            onClick={() => {
              if (commands) {
                change(draft.current);
                draft.current = "";
              } else {
                draft.current = input;
                change("/");
              }
              field.current?.focus({ preventScroll: true });
            }}
          >
            {commands ? "Esc" : "/ commands"}
          </button>
        </div>
      </form>
    </section>
  );
}
