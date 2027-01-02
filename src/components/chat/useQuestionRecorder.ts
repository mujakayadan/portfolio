import type { VAD } from "@ozymandiasthegreat/vad";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { matchesPlayback, type Packet, VoiceTurns } from "./voiceTurns";

type Status = "off" | "requesting" | "listening" | "recording";
interface Options {
  player: RefObject<HTMLAudioElement | null>;
  autoStart: boolean;
  onSpeech: () => void;
  onQuestion: (blob: Blob) => void;
}
export function useQuestionRecorder({ player, autoStart, onSpeech, onQuestion }: Options) {
  const [status, setStatus] = useState<Status>("off");
  const [error, setError] = useState("");
  const callbacks = useRef({ onSpeech, onQuestion });
  useEffect(() => {
    callbacks.current = { onSpeech, onQuestion };
  }, [onSpeech, onQuestion]);
  const cancel = useRef<(() => void) | null>(null);
  const stop = useCallback(() => cancel.current?.(), []);
  const start = useCallback(async () => {
    if (cancel.current || document.hidden) return;
    const audio = player.current;
    const controller = new AbortController();
    const { signal } = controller;
    let detector: VAD | undefined;
    let context: AudioContext | undefined;
    let stream: MediaStream | undefined;
    let capture: AudioWorkletNode | undefined;
    let timer = 0;
    const close = (message = "") => {
      if (signal.aborted) return;
      controller.abort();
      window.clearTimeout(timer);
      cancel.current = null;
      if (capture) {
        capture.port.onmessage = null;
        capture.port.close();
        capture.disconnect();
      }
      for (const track of stream?.getTracks() ?? []) track.stop();
      detector?.destroy();
      void context?.close();
      setStatus("off");
      setError(message);
    };
    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(
        () => close("Mic off after a minute of inactivity. Tap Mic to resume."),
        60000,
      );
    };
    cancel.current = () => close();
    setError("");
    setStatus("requesting");
    try {
      const ctx = new AudioContext({ sampleRate: 16000 });
      context = ctx;
      const [, , Detector] = await Promise.all([
        ctx.resume(),
        ctx.audioWorklet.addModule("/persona/capture.js"),
        import("@ozymandiasthegreat/vad").then((m) => m.default()),
      ]);
      if (signal.aborted) return;
      detector = new Detector(2, 16000); // libfvad aggressive mode
      const input = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
        video: false,
      });
      if (signal.aborted) {
        for (const track of input.getTracks()) track.stop();
        return;
      }
      stream = input;
      const lost = () => close("Mic disconnected. Tap Mic to reconnect.");
      for (const track of input.getTracks()) track.addEventListener("ended", lost, { signal });
      const node = new AudioWorkletNode(ctx, "call-capture", { numberOfOutputs: 0 });
      capture = node;
      node.addEventListener("processorerror", lost, { signal });

      let reference: Float32Array | undefined;
      let source = "";
      let tail = 0;
      // Use 60 ms of context. Two unrelated vowels can correlate over
      // a single 20 ms packet, especially for similarly pitched speakers.
      const recent = new Int16Array(960);
      const loadReference = async () => {
        if (!audio?.src || audio.src === source) return;
        const url = audio.src;
        source = url;
        reference = undefined;
        if (url.startsWith("blob:")) return;
        try {
          const response = await fetch(url, { signal, cache: "force-cache" });
          if (!response.ok || signal.aborted || source !== url) return;
          const decoded = await ctx.decodeAudioData(await response.arrayBuffer());
          if (!signal.aborted && source === url) reference = decoded.getChannelData(0);
        } catch {
          // Native acoustic echo cancellation remains active.
        }
      };
      audio?.addEventListener("loadstart", loadReference, { signal });
      void loadReference();

      const turns = new VoiceTurns(
        () => {
          resetTimer();
          setStatus("recording");
          callbacks.current.onSpeech();
        },
        (blob) => {
          resetTimer();
          setStatus("listening");
          callbacks.current.onQuestion(blob);
        },
        import.meta.env.PUBLIC_CALL_LIVE_URL ? 19 : 26,
      );
      node.port.onmessage = ({ data }: MessageEvent<Packet>) => {
        if (signal.aborted || !detector) return;
        if (document.hidden) {
          close();
          return;
        }
        const event = detector.processFrame(data);
        if (event < 0) {
          lost();
          return;
        }
        if (audio && !audio.paused && !audio.muted) tail = 14;
        else if (tail) tail--;
        recent.copyWithin(0, data.length);
        recent.set(data, recent.length - data.length);
        const echo = !!(
          event &&
          tail &&
          reference &&
          audio &&
          source === audio.src &&
          matchesPlayback(recent, reference, audio.currentTime)
        );
        turns.push(data, event === 1, tail > 0, echo);
      };
      ctx.createMediaStreamSource(input).connect(node);
      resetTimer();
      setStatus("listening");
    } catch {
      close("Mic unavailable. Check browser permissions or type a question.");
    }
  }, [player]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    if (autoStart) void start();
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [autoStart, start, stop]);
  return { status, error, start, stop };
}
