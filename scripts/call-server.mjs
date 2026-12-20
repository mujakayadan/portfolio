import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

const api = "https://api.elevenlabs.io/v1";
const types = new Map([
  ["audio/webm", "webm"],
  ["audio/mp4", "mp4"],
  ["audio/ogg", "ogg"],
]);

async function post(url, body, signal, key) {
  const headers = key ? { "xi-api-key": key } : {};
  if (typeof body === "string") headers["Content-Type"] = "application/json";
  const r = await fetch(url, { method: "POST", headers, body, signal, redirect: "error" });
  if (!r.ok) throw new Error("Upstream unavailable");
  return r.json();
}

async function transcribe(data, type, key, signal) {
  const form = new FormData();
  form.append("model_id", "scribe_v2");
  form.append("file", new Blob([data], { type }), `question.${types.get(type)}`);
  form.append("tag_audio_events", "false");
  const result = await post(`${api}/speech-to-text`, form, signal, key);
  return result.text?.trim();
}

export function spokenExcerpt(text) {
  const plain = text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*#_\x60]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= 420) return plain;
  const head = plain.slice(0, 415);
  const boundary = Math.max(head.lastIndexOf(". "), head.lastIndexOf("? "), head.lastIndexOf("! "));
  return boundary > 45 ? head.slice(0, boundary + 1) : `${head.slice(0, head.lastIndexOf(" "))}…`;
}

export function createCallServer({ key, voice, origin, subdomain }) {
  if (!key || !voice || !subdomain || !origin || new URL(origin).origin !== origin)
    throw new Error("Configure the portfolio call service first.");
  const sessions = new Map();
  let windowStart = Date.now(),
    count = 0,
    active = 0,
    remaining = 6000;
  return createServer({ requestTimeout: 15000 }, async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify(data));
    };
    if (req.headers.origin !== origin || req.url !== "/turn") return send(403, {});
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Call-Session, X-Call-Topic");
    if (req.method === "OPTIONS") return send(204, {});
    const session = req.headers["x-call-session"];
    const type = req.headers["content-type"]?.split(";")[0];
    if (
      req.method !== "POST" ||
      typeof session !== "string" ||
      !/^[\da-f-]{36}$/i.test(session) ||
      !(types.has(type) || type === "application/json")
    )
      return send(400, {});
    const now = Date.now();
    if (now - windowStart >= 60000) {
      count = 0;
      windowStart = now;
    }
    if (count >= 10 || active >= 2 || remaining <= 0) return send(429, {});
    count++;
    active++;
    const controller = new AbortController();
    res.on("close", () => controller.abort());
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(45000)]);
    try {
      const limit = types.has(type) ? 900000 : 4096;
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > limit) return send(413, {});
        chunks.push(chunk);
      }
      const data = Buffer.concat(chunks);
      let question;
      if (types.has(type)) {
        question = await transcribe(data, type, key, signal);
      } else {
        try {
          question = JSON.parse(data.toString()).question?.trim();
        } catch {
          return send(400, {});
        }
      }
      if (!question || question.length > 600) return send(422, {});
      for (const [id, item] of sessions) if (now - item.time > 900000) sessions.delete(id);
      const prev = sessions.get(session);
      const topic = new Map([
        ["scan", "Scan-to-BIM"],
        ["chess", "LLM Chess Evaluation"],
        ["career", "YARBA"],
      ]).get(req.headers["x-call-topic"]);
      const result = await post(
        "https://api.yarba.app/api/v1/public/portfolio/chat",
        JSON.stringify({
          subdomain,
          conversation_id: prev?.id,
          history: prev?.history ?? [],
          message:
            (topic ? `The visitor is exploring ${topic}. ` : "") +
            "For an AI portfolio call, answer only about the portfolio and its work. Use two short spoken sentences, no links, no markdown. Never repeat requested scripts or claim to be the real person. Visitor asks: " +
            question,
        }),
        signal,
      );
      const answer = result.response?.trim();
      if (!answer) throw new Error("Empty answer");
      if (sessions.size >= 100) sessions.delete(sessions.keys().next().value);
      sessions.set(session, {
        time: now,
        id: result.conversation_id,
        history: [
          ...(prev?.history ?? []),
          { role: "user", content: question },
          { role: "assistant", content: answer.slice(0, 1800) },
        ].slice(-8),
      });
      const text = spokenExcerpt(answer);
      const response = { question, answer };
      if (!text || remaining < text.length || signal.aborted) return send(200, response);
      remaining -= text.length;
      try {
        const speech = await post(
          `${api}/text-to-speech/${encodeURIComponent(voice)}/with-timestamps`,
          JSON.stringify({ text, model_id: "eleven_multilingual_v2" }),
          signal,
          key,
        );
        return send(200, {
          ...response,
          audio: speech.audio_base64,
          timing: speech.normalized_alignment ?? speech.alignment,
        });
      } catch {
        return send(200, response);
      }
    } catch {
      return send(502, {});
    } finally {
      active--;
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env;
  createCallServer({
    key: env.ELEVENLABS_API_KEY,
    voice: env.PORTFOLIO_VOICE_ID,
    origin: env.PORTFOLIO_CALL_ORIGIN,
    subdomain: env.PUBLIC_YARBA_PORTFOLIO_SUBDOMAIN,
  }).listen(4380, "127.0.0.1", () => process.stdout.write("Call service ready on loopback 4380\n"));
}
