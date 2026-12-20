import { useEffect, useRef, useState } from "react";

export function useQuestionRecorder(onQuestion: (blob: Blob) => void) {
  const [status, setStatus] = useState<"off" | "requesting" | "recording">("off");
  const [error, setError] = useState("");
  const generation = useRef(0);
  const cancel = useRef<((send: boolean) => void) | null>(null);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        generation.current++;
        cancel.current?.(false);
      }
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      generation.current++;
      document.removeEventListener("visibilitychange", hide);
      cancel.current?.(false);
    };
  }, []);
  const start = async () => {
    if (cancel.current) return;
    const turn = ++generation.current;
    setError("");
    let stopped = false;
    let stream: MediaStream | undefined;
    let recorder: MediaRecorder | undefined;
    let context: AudioContext | undefined;
    let timeout = 0;
    let monitor = 0;
    const chunks: Blob[] = [];
    const finish = (send: boolean) => {
      if (stopped) return;
      stopped = true;
      window.clearTimeout(timeout);
      window.clearInterval(monitor);
      if (recorder && recorder.state !== "inactive") {
        const mime = recorder.mimeType;
        recorder.onstop = () => {
          if (generation.current !== turn || !send) return;
          if (!chunks.length) {
            setError("No audio captured. Please try again.");
            return;
          }
          onQuestion(new Blob(chunks, { type: mime }));
        };
        recorder.stop();
      }
      for (const track of stream?.getTracks() ?? []) track.stop();
      void context?.close();
      setStatus("off");
      cancel.current = null;
    };
    cancel.current = finish;
    setStatus("requesting");
    try {
      const input = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false,
      });
      if (stopped) {
        for (const track of input.getTracks()) track.stop();
        return;
      }
      stream = input;
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find(
        (type) => MediaRecorder.isTypeSupported(type),
      );
      if (!mimeType) throw new Error("Recording unsupported");
      recorder = new MediaRecorder(input, { mimeType, audioBitsPerSecond: 48000 });
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onerror = () => {
        setError("Recording failed. Try typing instead.");
        finish(false);
      };
      recorder.start();
      setStatus("recording");
      timeout = window.setTimeout(() => finish(true), 25000);
      if (window.AudioContext) {
        context = new AudioContext();
        const analyser = context.createAnalyser();
        context.createMediaStreamSource(input).connect(analyser);
        const samples = new Uint8Array(analyser.fftSize);
        let lastSound = 0;
        let voiced = 0;
        monitor = window.setInterval(() => {
          analyser.getByteTimeDomainData(samples);
          const rms = Math.sqrt(
            samples.reduce((sum, v) => sum + (v - 128) ** 2, 0) / samples.length,
          );
          if (rms > 4) {
            lastSound = performance.now();
            voiced++;
          }
          if (voiced > 3 && performance.now() - lastSound > 1350) finish(true);
        }, 70);
      }
    } catch {
      if (!stopped) setError("Microphone unavailable. Check permission or type a question.");
      finish(false);
    }
  };
  return { status, error, start, stop: (send: boolean) => cancel.current?.(send) };
}
