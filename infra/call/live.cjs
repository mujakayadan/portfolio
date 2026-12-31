// This function has no public text-to-speech route. Only the turn service supplies text.
const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");

async function* speech(answer, voice, key, signal) {
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(voice) || !key || !answer || answer.length > 320)
    throw new Error("Invalid speech request");
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voice}/stream/with-timestamps?output_format=mp3_44100_128`,
    {
      method: "POST",
      signal,
      redirect: "error",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ text: answer, model_id: "eleven_flash_v2_5", language_code: "en" }),
    },
  );
  if (!response.ok || !response.body) throw new Error(`Speech status ${response.status}`);
  let pending = "",
    size = 0;
  for await (const text of response.body.pipeThrough(new TextDecoderStream())) {
    size += text.length;
    if (size > 1600000) throw new Error("Response too long");
    const lines = (pending + text).split("\n");
    pending = lines.pop();
    for (const line of lines) if (line.trim()) yield JSON.parse(line);
  }
  if (pending.trim()) yield JSON.parse(pending);
}

async function* packets(reply, credentials, signal) {
  const { speak, ...display } = reply;
  yield `${JSON.stringify({ reply: display })}\n`;
  if (speak === true && display.clip === "more") {
    try {
      const { voice, key } = await credentials();
      for await (const part of speech(display.answer, voice, key, signal)) {
        if (part.audio_base64)
          yield `${JSON.stringify({
            audio: part.audio_base64,
            alignment: part.normalized_alignment ?? part.alignment,
          })}\n`;
      }
    } catch {
      yield '{"fallback":true}\n';
    }
  }
  yield '{"done":true}\n';
}

module.exports = { speech, packets };

async function serve(event, stream, invoke, credentials, runtime) {
  const origin = event.headers?.origin;
  const respond = (statusCode) =>
    runtime.HttpResponseStream.from(stream, {
      statusCode,
      headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" },
    });
  if (
    !process.env.ORIGINS.split(",").includes(origin) ||
    event.requestContext?.http?.method !== "POST"
  ) {
    respond(403).end("{}");
    return;
  }
  if (typeof event.body !== "string" || event.body.length > 640000) {
    respond(413).end("{}");
    return;
  }
  let reply;
  try {
    const response = await invoke(event);
    if (response.statusCode !== 200) {
      respond(
        [400, 403, 413, 415, 422, 429].includes(response.statusCode) ? response.statusCode : 503,
      ).end("{}");
      return;
    }
    reply = JSON.parse(response.body);
  } catch {
    respond(503).end("{}");
    return;
  }
  const out = respond(200);
  const stop = new AbortController();
  out.once("close", () => stop.abort());
  const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(12000)]);
  await pipeline(Readable.from(packets(reply, credentials, signal)), out);
}
module.exports.serve = serve;

if (typeof awslambda !== "undefined") {
  const { LambdaClient, InvokeCommand } = require("@aws-sdk/client-lambda");
  const { SSMClient, GetParametersCommand } = require("@aws-sdk/client-ssm");
  const lambda = new LambdaClient({ maxAttempts: 1 });
  const ssm = new SSMClient({ maxAttempts: 1 });
  let cached;
  const credentials = async () => {
    if (cached && cached.until > Date.now()) return cached;
    const names = ["/portfolio/call/scribe", "/portfolio/call/voice"];
    const { Parameters } = await ssm.send(
      new GetParametersCommand({ Names: names, WithDecryption: true }),
    );
    const [key, voice] = names.map((name) => Parameters.find((p) => p.Name === name)?.Value);
    if (!voice || !key) throw new Error("Voice unavailable");
    cached = { key, voice, until: Date.now() + 300000 };
    return cached;
  };
  const invoke = async (event) => {
    const result = await lambda.send(
      new InvokeCommand({
        FunctionName: process.env.TURN,
        Payload: Buffer.from(JSON.stringify(event)),
      }),
    );
    if (result.FunctionError) throw new Error("Turn unavailable");
    return JSON.parse(Buffer.from(result.Payload).toString("utf8"));
  };
  module.exports.handler = awslambda.streamifyResponse(async (event, stream) =>
    serve(event, stream, invoke, credentials, awslambda),
  );
}
