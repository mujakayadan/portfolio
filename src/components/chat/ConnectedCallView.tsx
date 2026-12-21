import { useEffect, useRef, useState } from "react";
import {
  type PortfolioChatHistoryMessage,
  sendPortfolioChatMessage,
} from "../../services/portfolioChatApi";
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
  onContinueToChat: () => void;
  onHangUp: () => void;
  onTurn: (question: string, answer: string) => void;
}

export function ConnectedCallView({ animate, intro, onContinueToChat, onHangUp, onTurn }: Props) {
  const audio = useRef<HTMLAudioElement>(null);
  const task = useRef<AbortController | null>(null);
  const topic = useRef<string[]>([]);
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
    setInput("");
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
      if (typeof value === "string") setInput(value);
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
    setError("");
    if (endpoint) void mic.start();
    else speech.toggleListening();
  };
  return (
    <section
      className={compact ? "video-call compact" : "video-call"}
      aria-label="Connected call with muja.agent"
    >
      <div className="camera">
        <StudioPortrait audio={audio} animate={animate} timing={timing} />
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
        <div className="camera-header">
          <span>Muja · AI twin</span>
          <button type="button" disabled={listening} onClick={() => setCompact(!compact)}>
            {compact ? "Expand" : "Minimize"}
          </button>
          <button className="end-call" type="button" aria-label="Hang up" onClick={onHangUp}>
            End call ×
          </button>
        </div>
        <div className="camera-status" role="status">
          {listening
            ? mic.status === "requesting"
              ? "Requesting mic…"
              : "Listening…"
            : busy
              ? "Thinking…"
              : playing
                ? muted
                  ? "Speaking · muted"
                  : "Speaking"
                : "Ready"}
        </div>
      </div>
      <div className="call-body">
        <div className="captions" aria-live="polite" key={answer}>
          {question && <small>{question}</small>}
          {answer && <p>{answer}</p>}
          {(error || speech.error || mic.error) && (
            <p className="call-error">{error || speech.error || mic.error}</p>
          )}
        </div>
        <div className="call-actions">
          {(endpoint || speech.isSupported) && (
            <button type="button" className="talk" aria-pressed={listening} onClick={toggleMic}>
              {listening ? (mic.status === "requesting" ? "Cancel" : "Send now") : "● Talk"}
            </button>
          )}
          <button
            type="button"
            disabled={!ready || listening}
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
            {playing ? "Pause" : "Play"}
          </button>
          <button type="button" aria-pressed={muted} onClick={() => setMuted(!muted)}>
            {muted ? "Unmute" : "Mute"}
          </button>
          <button type="button" onClick={onContinueToChat}>
            Text chat
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(input.trim());
          }}
        >
          <input
            placeholder="Ask me anything about my background…"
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
            ↑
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
        <p className="call-note">
          {endpoint
            ? "Talk sends up to 15s to ElevenLabs. AI selects recorded replies or writes an answer using portfolio facts. Your camera stays off."
            : "Recorded tours · Questions get text replies via YARBA. Talk uses browser speech recognition."}
        </p>
      </div>
    </section>
  );
}
