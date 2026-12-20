import { useEffect, useRef, useState } from "react";

export function useQuestionRecorder(onQuestion: (blob: Blob) => void) {
  const [status, setStatus] = useState<"off" | "requesting" | "recording">("off");
  const [error, setError] = useState("");
  const cancel = useRef<((send: boolean) => void) | null>(null);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) cancel.current?.(false);
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      cancel.current?.(false);
    };
  }, []);
  const start = async () => {
    if (cancel.current) return;
    let stream: MediaStream | undefined;
    let context: AudioContext | undefined;
    let timer = 0;
    let done = false;
    const packets: Int16Array<ArrayBuffer>[] = [];
    let first = -1,
      last = -1,
      voiced = 0;
    const finish = (send: boolean) => {
      if (done) return;
      done = true;
      cancel.current = null;
      window.clearTimeout(timer);
      for (const track of stream?.getTracks() ?? []) track.stop();
      void context?.close();
      setStatus("off");
      if (!send) return;
      if (voiced < 3) {
        setError("No speech detected. Try again closer to your microphone.");
        return;
      }
      const frames = packets.slice(Math.max(0, first - 10), last + 8);
      onQuestion(new Blob(frames, { type: "application/octet-stream" }));
    };
    setError("");
    cancel.current = finish;
    setStatus("requesting");
    try {
      context = new AudioContext({ sampleRate: 16000 });
      await context.resume();
      if (done) return;
      await context.audioWorklet.addModule("/persona/capture.js");
      if (done) return;
      const input = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      if (done) {
        for (const track of input.getTracks()) track.stop();
        return;
      }
      stream = input;
      const node = new AudioWorkletNode(context, "call-capture", { numberOfOutputs: 0 });
      let floor = 0.003;
      node.port.onmessage = ({ data }: MessageEvent<Int16Array<ArrayBuffer>>) => {
        if (done) return;
        const i = packets.length;
        packets.push(data);
        const rms = Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length) / 32768;
        if (rms > Math.max(0.009, floor * 3)) {
          if (first < 0) first = i;
          last = i;
          voiced++;
        } else floor = 0.92 * floor + 0.08 * rms;
        if ((voiced >= 4 && i - last >= 26) || packets.length >= 750) finish(true);
      };
      context.createMediaStreamSource(input).connect(node);
      setStatus("recording");
      timer = window.setTimeout(() => finish(true), 15000);
    } catch {
      if (!done) setError("Microphone unavailable. Check permission or type a question.");
      finish(false);
    }
  };
  return { status, error, start, stop: (send: boolean) => cancel.current?.(send) };
}
