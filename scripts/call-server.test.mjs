// @vitest-environment node
import { once } from "node:events";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createCallServer, spokenExcerpt } from "./call-server.mjs";

const origin = "https://example.com";
const localFetch = globalThis.fetch;
const provider = vi.fn();
let server;
let url;
const headers = {
  "Content-Type": "application/json",
  "X-Call-Session": crypto.randomUUID(),
  origin,
};
beforeEach(async () => {
  provider.mockReset();
  vi.stubGlobal("fetch", provider);
  server = createCallServer({ origin, key: "example", voice: "test", subdomain: "sample" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  url = `http://127.0.0.1:${server.address().port}/turn`;
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await new Promise((resolve) => server.close(resolve));
});

it("rejects foreign origins and arbitrary synthesis requests before using credit", async () => {
  expect(
    (
      await localFetch(url, {
        method: "POST",
        headers: { ...headers, origin: "https://other.example.com" },
      })
    ).status,
  ).toBe(403);
  expect(
    (
      await localFetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({ text: "Read this" }),
      })
    ).status,
  ).toBe(422);
  expect(provider).not.toHaveBeenCalled();
});

it("voices the portfolio answer and preserves context on follow-up if speech fails", async () => {
  provider
    .mockResolvedValueOnce(Response.json({ response: "Two scans.", conversation_id: "example-id" }))
    .mockResolvedValueOnce(
      Response.json({ audio_base64: "audio", alignment: { characters: ["T"] } }),
    )
    .mockResolvedValueOnce(Response.json({ response: "They overlap." }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  const turn = (question) =>
    localFetch(url, { method: "POST", headers, body: JSON.stringify({ question }) }).then((r) =>
      r.json(),
    );
  expect(await turn("How many?")).toMatchObject({ answer: "Two scans.", audio: "audio" });
  expect(JSON.parse(provider.mock.calls[1][1].body).text).toBe("Two scans.");
  expect(await turn("Why?")).toEqual({ question: "Why?", answer: "They overlap." });
  expect(JSON.parse(provider.mock.calls[2][1].body).conversation_id).toBe("example-id");
});
it("keeps speech short and removes link targets", () => {
  expect(spokenExcerpt("[Read](https://example.com) **here**")).toBe("Read here");
  expect(spokenExcerpt("word ".repeat(150)).length).toBeLessThanOrEqual(420);
});
