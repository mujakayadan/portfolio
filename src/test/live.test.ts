import { expect, it, vi } from "vitest";
import { packets, playLive } from "../components/chat/live";

function mockStream(s: string) {
  const bytes = new TextEncoder().encode(s);
  return new ReadableStream<Uint8Array>({
    start(c) {
      for (const b of bytes) c.enqueue(Uint8Array.of(b));
      c.close();
    },
  });
}
it("keeps split UTF-8 and separate packets intact", async () => {
  const parts = packets(mockStream('{"reply":{"answer":"café"}}\n{"done":true}\n'));
  expect((await parts.next()).value).toEqual({ reply: { answer: "café" } });
  expect((await parts.next()).done).toBe(true);
});
it("rejects a truncated stream", async () => {
  await expect(packets(mockStream('{"reply"')).next()).rejects.toThrow();
});
it("does not play stale or rejected audio", async () => {
  const start = vi.fn();
  for (const aborted of [false, true]) {
    const controller = new AbortController();
    if (aborted) controller.abort();
    const data = aborted ? '{"audio":"YQ=="}' : '{"fallback":true}';
    expect(
      await playLive(packets(mockStream(`${data}\n{"done":true}\n`)), controller.signal, start),
    ).toBe(false);
  }
  expect(start).not.toHaveBeenCalled();
});
