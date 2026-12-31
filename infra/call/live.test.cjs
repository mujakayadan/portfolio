const { test } = require("node:test");
const assert = require("node:assert/strict");
const { PassThrough } = require("node:stream");
const { serve, packets } = require("./live.cjs");
const origin = "https://example.com";
process.env.ORIGINS = origin;
const turn = {
  headers: { origin },
  requestContext: { http: { method: "POST" } },
  body: '{"speak":true,"answer":"visitor text"}',
};
async function request(event, invoke, credentials) {
  const stream = new PassThrough();
  let status,
    body = "";
  stream.on("data", (part) => {
    body += part.toString();
  });
  await serve(event, stream, invoke, credentials, {
    HttpResponseStream: {
      from(s, meta) {
        status = meta.statusCode;
        return s;
      },
    },
  });
  return { status, body };
}
test("reject cross-origin, excessive and rate-limited turns before paid synthesis", async () => {
  const fail = () => assert.fail();
  assert.equal((await request({ ...turn, headers: {} }, fail, fail)).status, 403);
  assert.equal((await request({ ...turn, body: "x".repeat(640001) }, fail, fail)).status, 413);
  assert.equal((await request(turn, () => ({ statusCode: 429 }), fail)).status, 429);
});
test("visitor flags cannot opt a reply into speech", async () => {
  let requests = 0;
  const result = await request(
    turn,
    () => ({
      statusCode: 200,
      body: JSON.stringify({ clip: "more", answer: "Public caption", speak: false }),
    }),
    () => {
      requests++;
    },
  );
  assert.equal(requests, 0);
  assert.equal(result.status, 200);
  assert.doesNotMatch(result.body, /visitor|speak/);
  assert.match(result.body, /Public caption/);
});
test("return caption before provider access and support fallback", async () => {
  const gen = packets({ speak: true, clip: "more", answer: "Public caption" }, () => {
    throw new Error("unavailable");
  });
  assert.match((await gen.next()).value, /Public caption/);
  assert.match((await gen.next()).value, /fallback/);
  assert.match((await gen.next()).value, /done/);
});
test("stream only the screened server answer across provider chunk splits", async (t) => {
  let text;
  t.mock.method(globalThis, "fetch", async (_, options) => {
    text = JSON.parse(options.body).text;
    return new Response(
      new ReadableStream({
        start(c) {
          for (const s of ['{"audio_ba', 'se64":"YQ=="}\n{"audio_base64":"Yg=="}'])
            c.enqueue(new TextEncoder().encode(s));
          c.close();
        },
      }),
    );
  });
  const result = await request(
    turn,
    () => ({
      statusCode: 200,
      body: JSON.stringify({ speak: true, clip: "more", answer: "Public caption" }),
    }),
    () => ({ key: "fixture", voice: "fixturevoice" }),
  );
  assert.equal(text, "Public caption");
  assert.deepEqual(
    result.body
      .trim()
      .split("\n")
      .map((s) => JSON.parse(s).audio)
      .filter(Boolean),
    ["YQ==", "Yg=="],
  );
});
