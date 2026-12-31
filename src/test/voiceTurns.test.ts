import { describe, expect, it, vi } from "vitest";
import { matchesPlayback, VoiceTurns } from "../components/chat/voiceTurns";

function fixture(endPause?: number) {
  const start = vi.fn(),
    send = vi.fn<(clip: Blob) => void>();
  const turns = new VoiceTurns(start, send, endPause);
  const feed = (count: number, voice = false, playing = false, echo = false) => {
    for (let i = 0; i < count; i++)
      turns.push(new Int16Array(320).fill(voice ? 1700 : 0), voice, playing, echo);
  };
  return { feed, start, send };
}

describe("hands-free voice turns", () => {
  it("waits 380 ms in live mode and preserves shorter hesitations", () => {
    const { feed, send } = fixture(19);
    feed(20, true);
    feed(18);
    feed(10, true);
    feed(18);
    expect(send).not.toHaveBeenCalled();
    feed(1);
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("keeps one detector open and interrupts before sending each question", () => {
    const { feed, start, send } = fixture();
    for (let i = 1; i <= 2; i++) {
      feed(20);
      feed(4, true, true);
      expect(start).toHaveBeenCalledTimes(i - 1);
      feed(1, true, true);
      expect(start).toHaveBeenCalledTimes(i);
      feed(6, true);
      feed(18);
      feed(14, true);
      feed(25);
      expect(send).toHaveBeenCalledTimes(i - 1);
      feed(1);
      expect(send).toHaveBeenCalledTimes(i);
      expect(send.mock.calls[i - 1][0].type).toBe("application/octet-stream");
      expect(send.mock.calls[i - 1][0].size).toBe((14 + 6 + 18 + 14 + 7) * 640);
    }
  });
  it("rejects silence, isolated peaks and the speaker's own playback", () => {
    const { feed, start, send } = fixture();
    feed(1000);
    feed(3, true);
    feed(200);
    feed(500, true, true, true);
    feed(50);
    expect(start).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
  it("bounds each clip and waits for a pause after sustained speech", () => {
    const { feed, send } = fixture();
    feed(2400, true);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].size).toBe(15 * 16000 * 2);
    feed(26);
    feed(5, true);
    feed(26);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][0].size).toBeGreaterThanOrEqual(6400);
  });
  it("recognizes a delayed, attenuated copy but allows unrelated speech", () => {
    const clip = Float32Array.from(
      { length: 16000 },
      (_, i) =>
        Math.sin(i * 0.11 + 0.000017 * i * i) * Math.sin(i * 0.012) + 0.3 * Math.sin(i * 0.23),
    );
    const delayed = Int16Array.from(clip.slice(6021, 6981), (x) => x * 4200);
    expect(matchesPlayback(delayed, clip, 0.6)).toBe(true);
    expect(matchesPlayback(new Int16Array(960), clip, 0.6)).toBe(false);
    const other = Int16Array.from(
      { length: 960 },
      (_, i) => 4000 * Math.sin(i * 0.37) * Math.cos(i * 0.19),
    );
    expect(matchesPlayback(other, clip, 0.6)).toBe(false);
  });
});
