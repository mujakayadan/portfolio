import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useQuestionRecorder } from "../components/chat/useQuestionRecorder";

vi.mock("@ozymandiasthegreat/vad", () => ({
  default: async () =>
    class {
      processFrame(frame: Int16Array) {
        return Number(!!frame[0]);
      }
      destroy() {}
    },
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup() {
  const stop = vi.fn();
  const track = Object.assign(new EventTarget(), { stop });
  const stream = { getTracks: () => [track] };
  const request = vi.fn(async () => stream);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: request } });
  const port = { onmessage: null as null | ((e: { data: Int16Array }) => void), close: vi.fn() };
  const close = vi.fn();
  vi.stubGlobal(
    "AudioContext",
    class {
      audioWorklet = { addModule: async () => {} };
      async resume() {}
      close = close;
      createMediaStreamSource() {
        return { connect: vi.fn() };
      }
    },
  );
  vi.stubGlobal(
    "AudioWorkletNode",
    class extends EventTarget {
      port = port;
      disconnect() {}
    },
  );
  const options = {
    autoStart: false,
    player: { current: null },
    onSpeech: vi.fn(),
    onQuestion: vi.fn(),
  };
  const hook = renderHook(() => useQuestionRecorder(options));
  const speak = () => {
    for (let i = 0; i < 12; i++) port.onmessage?.({ data: new Int16Array(320).fill(1600) });
  };
  return { hook, request, stream, stop, close, speak, options };
}
describe("call microphone lifecycle", () => {
  it("never asks on listen-only and releases a late permission grant", async () => {
    const { hook, request, stream, stop, close } = setup();
    expect(request).not.toHaveBeenCalled();
    let resolve!: (value: typeof stream) => void;
    request.mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    let starting!: Promise<void>;
    await act(async () => {
      starting = hook.result.current.start();
    });
    expect(request).toHaveBeenCalledOnce();
    act(() => hook.result.current.stop());
    await act(async () => {
      resolve(stream);
      await starting;
    });
    expect(stop).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    expect(hook.result.current.status).toBe("off");
  });
  it("discards an incomplete interruption when the page leaves", async () => {
    const { hook, speak, stop, options } = setup();
    await act(() => hook.result.current.start());
    act(speak);
    expect(options.onSpeech).toHaveBeenCalledOnce();
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(stop).toHaveBeenCalledOnce();
    expect(hook.result.current.status).toBe("off");
    expect(options.onQuestion).not.toHaveBeenCalled();
  });
  it("closes an idle mic without submitting silence", async () => {
    vi.useFakeTimers();
    const { hook, stop, options } = setup();
    await act(() => hook.result.current.start());
    expect(hook.result.current.status).toBe("listening");
    act(() => {
      vi.advanceTimersByTime(60000);
    });
    expect(stop).toHaveBeenCalledOnce();
    expect(options.onQuestion).not.toHaveBeenCalled();
  });
});
