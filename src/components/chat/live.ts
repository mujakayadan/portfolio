interface Packet {
  audio?: string;
  reply?: Reply;
  done?: boolean;
  fallback?: boolean;
}
export interface Reply {
  question: string;
  answer: string;
  clip?: string;
  source?: string;
}

export async function* packets(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = "",
    size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw new Error("Incomplete reply");
      size += value.length;
      if (size > 1800000) throw new Error("Reply too large");
      const lines = (pending + decoder.decode(value, { stream: true })).split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        const part: Packet = JSON.parse(line);
        if (part.done) return;
        yield part;
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

function wait(target: EventTarget, name: string, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      target.removeEventListener(name, complete);
      target.removeEventListener("error", fail);
      signal.removeEventListener("abort", fail);
    };
    function complete() {
      cleanup();
      resolve();
    }
    function fail() {
      cleanup();
      reject(new Error("Playback stopped"));
    }
    if (signal.aborted) return fail();
    target.addEventListener(name, complete);
    target.addEventListener("error", fail);
    signal.addEventListener("abort", fail);
  });
}

export async function playLive(
  parts: AsyncGenerator<Packet, void>,
  signal: AbortSignal,
  start: (url: string) => void,
) {
  let source: MediaSource | undefined;
  let buffer: SourceBuffer | undefined;
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  function url(value: Blob | MediaSource) {
    const link = URL.createObjectURL(value);
    signal.addEventListener("abort", () => URL.revokeObjectURL(link), { once: true });
    return link;
  }
  try {
    for await (const part of parts) {
      if (signal.aborted) return false;
      if (part.fallback) throw new Error("Voice unavailable");
      if (!part.audio) continue;
      const bytes = Uint8Array.from(atob(part.audio), (c) => c.charCodeAt(0));
      if (
        !source &&
        typeof MediaSource !== "undefined" &&
        MediaSource.isTypeSupported("audio/mpeg")
      ) {
        source = new MediaSource();
        const opened = wait(
          source,
          "sourceopen",
          AbortSignal.any([signal, AbortSignal.timeout(3000)]),
        );
        start(url(source));
        await opened;
        buffer = source.addSourceBuffer("audio/mpeg");
      }
      if (buffer) {
        buffer.appendBuffer(bytes);
        await wait(buffer, "updateend", AbortSignal.any([signal, AbortSignal.timeout(3000)]));
      } else chunks.push(bytes);
    }
    if (signal.aborted) return false;
    if (source) {
      source.endOfStream();
      return true;
    }
    if (!chunks.length) return false;
    start(url(new Blob(chunks, { type: "audio/mpeg" })));
    return true;
  } catch {
    if (source?.readyState === "open" && !buffer?.updating) source.endOfStream();
    return false;
  }
}
