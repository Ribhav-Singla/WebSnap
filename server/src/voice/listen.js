// WebSocket /listen: the browser streams the microphone while the user speaks.
//   client -> {type:"start", key, lang}, then binary 16 kHz 16-bit mono PCM, then {type:"end"}
//   server -> {type:"partial", text} while speaking, then {type:"final", text} or {type:"error", error}
// Bakbak transcribes whole clips, so a partial is the clip so far, sent one at a time.
import { WebSocketServer } from "ws";
import { getSettings } from "../core/settings.js";
import { writeLog } from "../logging/logs.js";
import { listenInr } from "../logging/costs.js";
import { transcribe, VoiceError } from "./bakbak.js";
import { LANG } from "./speak.js";

const SAMPLE_RATE = 16000;
const MAX_BYTES = SAMPLE_RATE * 2 * 35; // the client stops at 30 s
const PARTIAL_EVERY_MS = 1500;
const MAX_CONNECTION_MS = 90_000;

export function attachListen(server) {
  const wss = new WebSocketServer({ server, path: "/listen", maxPayload: 64 * 1024 });
  wss.on("connection", (ws, req) => {
    const started = Date.now();
    const log = { origin: req.headers.origin || null, ip: req.headers["x-forwarded-for"]?.split(",")[0] || req.socket.remoteAddress, operation: "LISTEN" };
    const chunks = [];
    let bytes = 0, session, finished = false, partialBusy = false, partialBytes = 0;
    let billedSeconds = 0, requests = 0; // what Bakbak was sent: every partial sends the clip from the start again

    function transcribeClip(options) {
      const pcm = Buffer.concat(chunks);
      billedSeconds += Math.ceil(pcm.length / (SAMPLE_RATE * 2)); // billed per second; counted when sent, so a failed request counts too
      requests++;
      return transcribe({ ...options, pcm });
    }
    function record(status, error) {
      const cost = requests && { costInr: listenInr(billedSeconds), audioSeconds: billedSeconds, requests };
      if (cost) console.log(`COST        Bakbak listening: ₹${cost.costInr.toFixed(4)} (${billedSeconds} s of audio in ${requests} requests)`);
      writeLog({ ...log, status, ms: Date.now() - started, ...cost, ...(error && { error }) });
    }

    const timeout = setTimeout(() => ws.terminate(), MAX_CONNECTION_MS);
    const send = (message) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(message));
    function finish(status, message) {
      if (finished) return;
      finished = true;
      send(message);
      ws.close();
      console.log(`WS /listen  ${message.error ? `failed: ${message.error}` : "transcribed"} (${Date.now() - started} ms)`);
      record(status, message.error);
    }
    function fail(error) {
      if (!(error instanceof VoiceError)) console.error(error);
      finish(error.status || (error instanceof VoiceError ? 502 : 500), { type: "error", error: error instanceof VoiceError ? error.message : "Server error" });
    }

    async function open({ key, lang }) {
      const refuse = (status, message) => { throw Object.assign(new VoiceError(message), { status }); };
      const settings = await getSettings();
      log.clientKey = typeof key === "string" ? `…${key.slice(-4)}` : null;
      // Browsers do not apply CORS to WebSockets, so check the origin here.
      if (!settings.origins.includes("*") && !settings.origins.includes(req.headers.origin)) refuse(403, "Origin not allowed");
      if (!settings.clientKeys.has(key)) refuse(401, "Invalid client key");
      if (!settings.BAKBAK_API_KEY) refuse(503, "Voice is not configured: set BAKBAK_API_KEY in the dashboard");
      if (!LANG.test(lang)) refuse(400, "Invalid lang");
      return { lang, key: settings.BAKBAK_API_KEY, sampleRate: SAMPLE_RATE };
    }

    const partials = setInterval(async () => {
      if (!session || partialBusy || finished || bytes === partialBytes) return;
      partialBusy = true;
      partialBytes = bytes;
      try {
        const text = await transcribeClip(await session);
        if (!finished && text) send({ type: "partial", text });
      } catch { /* only a preview: the final transcript reports errors */ }
      partialBusy = false;
    }, PARTIAL_EVERY_MS);

    ws.on("message", async (data, isBinary) => {
      if (finished) return;
      if (isBinary) {
        bytes += data.length;
        if (bytes > MAX_BYTES) return finish(413, { type: "error", error: "Recording is too long" });
        chunks.push(data);
        return;
      }
      try {
        let message;
        try { message = JSON.parse(data); } catch { throw Object.assign(new VoiceError("Invalid message"), { status: 400 }); }
        if (message?.type === "start" && !session) {
          session = open(message);
          await session;
          console.log(`WS /listen  connected successfully (${log.origin}, ${message.lang})`);
        } else if (message?.type === "end" && session) {
          clearInterval(partials);
          const options = await session;
          const text = bytes ? await transcribeClip(options) : "";
          finish(200, { type: "final", text });
        }
      } catch (error) { fail(error); }
    });
    ws.on("error", () => {});
    ws.on("close", () => {
      console.log("WS /listen  closed");
      if (!finished && requests) record(499, "Cancelled, or nothing was said"); // no result, but Bakbak was still used
      finished = true;
      clearInterval(partials);
      clearTimeout(timeout);
    });
  });
}
