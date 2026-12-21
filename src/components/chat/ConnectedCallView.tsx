import { useEffect, useRef, useState } from "react";
import {
  type PortfolioChatHistoryMessage,
  sendPortfolioChatMessage,
} from "../../services/portfolioChatApi";
import { CallWaveform } from "./CallWaveform";
import { Icon } from "./Icon";
import mouthTracks from "./mouthTracks.json";
import { StudioPortrait, type Timing } from "./StudioPortrait";
import { useQuestionRecorder } from "./useQuestionRecorder";
import { useSpeechInput } from "./useSpeechInput";
import "../../styles/call.css";

import { prompts, type Tour, tours } from "./types";

const tracks: Record<string, string> = mouthTracks;
const endpoint = import.meta.env.PUBLIC_CALL_API_URL;

type Clip = Tour | "hello";
interface Reply {
  question: string;
  answer: string;
  clip?: string;
  source?: string;
}
interface Props {
  animate: boolean;
  intro: Clip;
  onContinueToChat: (draft: string) => void;
  left: boolean;
  onDock: () => void;
  onHangUp: () => void;
  onTurn: (question: string, answer: string) => void;
}

function Duration() {
  const [start] = useState(() => Date.now());
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(
      () => setSeconds(Math.floor((Date.now() - start) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [start]);
  return (
    <time>
      {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
    </time>
  );
}
export function ConnectedCallView({
  left,
  onDock,
  animate,
  intro,
  onContinueToChat,
  onHangUp,
  onTurn,
}: Props) {
  const audio = useRef<HTMLAudioElement>(null);
  const task = useRef<AbortController | null>(null);
  const topic = useRef<string[]>([]);
  const [typing, setTyping] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const [compact, setCompact] = useState(false);
  const session = useRef("");
  const history = useRef<PortfolioChatHistoryMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [timing, setTiming] = useState<Timing>();
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(false);

  function interrupt() {
    task.current?.abort();
    task.current = null;
    audio.current?.pause();
    setBusy(false);
    setPlaying(false);
  }
  function begin() {
    interrupt();
    const controller = new AbortController();
    task.current = controller;
    setError("");
    setReady(false);
    setBusy(true);
    return controller.signal;
  }
  function speak(src: string, alignment: Timing | undefined, signal: AbortSignal) {
    const player = audio.current;
    if (!player || signal.aborted) return;
    setTiming(alignment);
    setReady(true);
    player.src = src;
    void player.play().catch(() => {
      if (!signal.aborted) setError("Press Play to hear the reply.");
    });
  }
  async function clip(id: Clip) {
    const signal = begin();
    topic.current = id === "hello" ? [] : [id];
    setQuestion(id === "hello" ? "" : tours[id]);
    setAnswer("");
    try {
      const response = await fetch(`/persona/${id}.json`, { signal });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (signal.aborted) return;
      setAnswer(data.text);
      speak(`/persona/${id}.mp3`, tracks[id], signal);
    } catch {
      if (!signal.aborted) setError("Introduction unavailable. Ask a question below.");
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }
  async function ask(value: Blob | string) {
    if (typeof value === "string" && !value.trim()) return;
    const signal = begin();
    setQuestion(typeof value === "string" ? value : "Transcribing…");
    if (typeof value === "string") setInput("");
    setTyping(false);
    setAnswer("");
    try {
      let result: Reply;
      if (endpoint) {
        if (!session.current) session.current = crypto.randomUUID();
        const response = await fetch(endpoint, {
          method: "POST",
          signal: AbortSignal.any([signal, AbortSignal.timeout(19000)]),
          headers: {
            "X-Call-Session": session.current,
            "X-Call-Topic": topic.current.join(","),
            "Content-Type": typeof value === "string" ? "application/json" : value.type,
          },
          body: typeof value === "string" ? JSON.stringify({ question: value }) : value,
        });
        if (!response.ok) {
          if (response.status === 429)
            throw new Error("Call limit reached. Switch to text chat or try later.");
          if (response.status === 422) throw new Error("I missed that. Please ask again.");
          throw new Error();
        }
        result = await response.json();
      } else if (typeof value === "string") {
        const reply = await sendPortfolioChatMessage({
          message: value,
          history: history.current.slice(-8),
        });
        result = { question: value, answer: reply.response };
      } else return;
      if (signal.aborted) return;
      if (!result.answer || !result.question) throw new Error();
      setQuestion(result.question);
      setAnswer(result.answer);
      history.current = [
        ...history.current,
        { role: "user" as const, content: result.question },
        { role: "assistant" as const, content: result.answer },
      ].slice(-8);
      onTurn(result.question, result.answer);
      if (result.clip && /^[a-z]{2,24}$/.test(result.clip)) {
        const path = `/persona/replies/${result.clip}`;
        topic.current = [...topic.current.slice(-3), result.source ?? result.clip];
        speak(`${path}.mp3`, tracks[`replies/${result.clip}`], signal);
      } else setError("Text reply · voice unavailable");
    } catch (e) {
      if (signal.aborted) return;
      if (typeof value === "string") {
        setInput(value);
        setTyping(true);
      }
      setQuestion("");
      setError(
        e instanceof Error && /^(Call limit|I missed)/.test(e.message)
          ? e.message
          : "Call service unavailable. Try text chat.",
      );
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }
  const speech = useSpeechInput((text) => void ask(text));
  const mic = useQuestionRecorder((blob) => void ask(blob));
  const listening = mic.status !== "off" || speech.isListening;
  useEffect(() => {
    if (typing && !compact) field.current?.focus({ preventScroll: true });
  }, [typing, compact]);
  const mountedClip = useRef(clip);
  useEffect(() => {
    const player = audio.current;
    void mountedClip.current(intro);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onHangUp();
    };
    window.addEventListener("keydown", key);
    return () => {
      task.current?.abort();
      player?.pause();
      window.removeEventListener("keydown", key);
    };
  }, [intro, onHangUp]);
  const toggleMic = () => {
    if (listening) {
      if (endpoint) mic.stop(mic.status === "recording");
      else speech.stopListening();
      return;
    }
    interrupt();
    setTyping(false);
    setError("");
    if (endpoint) void mic.start();
    else speech.toggleListening();
  };
  const micLabel = listening ? (mic.status === "requesting" ? "Cancel" : "Send now") : "Talk";
  const problem = error || speech.error || mic.error;
  const status = listening
    ? mic.status === "requesting"
      ? "Requesting mic…"
      : "Listening…"
    : busy
      ? "Thinking…"
      : playing
        ? muted
          ? "Speaking · muted"
          : "Speaking"
        : ready
          ? "Ready"
          : "Connected";
  return (
    <section
      className={compact ? "video-call compact" : "video-call muja-panel-enter"}
      data-typing={typing}
      aria-label="Connected call with muja.agent"
    >
      <div className="camera">
        <StudioPortrait audio={audio} animate={animate} timing={timing} />
      </div>
      <audio
        ref={audio}
        muted={muted}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => {
          setPlaying(false);
          setError("Audio unavailable. Read the caption below.");
        }}
      />
      <header className="camera-header">
        <button
          type="button"
          title={compact ? "Expand" : "Minimize"}
          aria-label={compact ? "Expand" : "Minimize"}
          disabled={listening}
          onClick={() => setCompact(!compact)}
        >
          <Icon name={compact ? "max" : "min"} />
        </button>
        <div>
          <strong>Muja · AI twin</strong>
          <Duration />
        </div>
        <button
          type="button"
          className="dock-switch"
          onClick={onDock}
          title={left ? "Move right" : "Move left"}
          aria-label={left ? "Move right" : "Move left"}
        >
          <Icon name="dock" />
        </button>
        {compact && (
          <button type="button" className="hang" aria-label="Hang up" onClick={onHangUp}>
            <Icon name="end" />
          </button>
        )}
      </header>
      {!compact && (
        <div className="call-body">
          <div className="voice-line">
            <div role="status">
              <CallWaveform active={playing || listening} animate={animate} site="portfolio" />
              {status}
            </div>
            {ready && (
              <button
                type="button"
                disabled={listening}
                aria-label={playing ? "Pause" : "Play"}
                title={playing ? "Pause" : "Play"}
                onClick={() => {
                  const player = audio.current;
                  if (!player) return;
                  if (playing) player.pause();
                  else {
                    setError("");
                    void player.play().catch(() => setError("Playback blocked."));
                  }
                }}
              >
                <Icon name={playing ? "pause" : "play"} />
              </button>
            )}
          </div>
          <div className="captions" key={answer} aria-live="polite">
            {question && <small>{question}</small>}
            {answer && <p>{answer}</p>}
          </div>
          {problem && (
            <p className="call-error" role="alert">
              {problem}
            </p>
          )}
          {typing && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!busy && !listening) void ask(input.trim());
                }}
              >
                <input
                  ref={field}
                  placeholder="Type a question…"
                  aria-label="Video call question"
                  value={input}
                  disabled={listening}
                  maxLength={400}
                  onChange={(e) => setInput(e.target.value)}
                />
                <button
                  type="submit"
                  disabled={busy || listening || !input.trim()}
                  aria-label="Send question"
                >
                  <Icon name="send" />
                </button>
              </form>
              <div className="call-tours">
                {prompts.map(([label, prompt]) => (
                  <button
                    key={label}
                    type="button"
                    disabled={listening || busy}
                    onClick={() => void ask(prompt)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="handset">
            {(endpoint || speech.isSupported) && (
              <button
                type="button"
                aria-pressed={listening}
                aria-describedby="mic-policy"
                onClick={toggleMic}
              >
                <span className={listening ? "hang" : "talk"}>
                  <Icon name={listening ? "stop" : "mic"} />
                </span>
                {micLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMuted(!muted)}
              aria-pressed={muted}
              title={muted ? "Unmute speaker" : "Mute speaker"}
            >
              <span>
                <Icon name={muted ? "muted" : "speaker"} />
              </span>
              {muted ? "Unmute" : "Mute"}
            </button>
            <button
              type="button"
              onClick={() => setTyping(!typing)}
              aria-expanded={typing}
              disabled={listening}
            >
              <span>
                <Icon name="keyboard" />
              </span>
              {typing ? "Hide" : "Type"}
            </button>
            <button
              type="button"
              aria-label="Text chat"
              onClick={() => onContinueToChat(input.trim())}
            >
              <span>
                <Icon name="terminal" />
              </span>
              Text chat
            </button>
            <button type="button" aria-label="Hang up" onClick={onHangUp}>
              <span className="hang">
                <Icon name="end" />
              </span>
              End
            </button>
          </div>
          <p id="mic-policy" className="call-note">
            {endpoint
              ? "Talk sends up to 15s to ElevenLabs. Replies use recorded clips or AI text. Camera off."
              : "Recorded voice · Text replies via YARBA. Talk uses browser speech recognition. Camera off."}
          </p>
        </div>
      )}
    </section>
  );
}
