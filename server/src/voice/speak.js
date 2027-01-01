// POST /speak { text, lang } -> streamed 24 kHz 16-bit mono PCM.
import express from "express";
import { clientCors } from "../core/act.js";
import { getSettings } from "../core/settings.js";
import { writeLog } from "../logging/logs.js";
import { addSpeechCost, speechInr } from "../logging/costs.js";
import { speak as synthesize, VoiceError } from "./bakbak.js";

export const LANG = /^[a-z]{2,3}(-[a-z]{2,4})?$/i;
const MAX_TEXT = 600;

export const speak = express.Router();

speak.options("/speak", clientCors);
speak.post("/speak", clientCors, express.json({ limit: "16kb" }), async (req, res) => {
  const started = Date.now();
  const { text, lang } = req.body || {};
  const key = req.get("authorization")?.replace(/^Bearer\s+/i, "");
  const log = { origin: req.get("origin") || null, ip: req.ip, clientKey: key ? `…${key.slice(-4)}` : null, operation: "SPEAK" };
  let spoke = false; // whether Bakbak produced audio, so whether it is billed
  let model; // the voice's model, which sets the price
  const done = (status, error) => writeLog({ ...log, status, ms: Date.now() - started, ...(spoke && { costInr: speechInr(text, model) }), ...(error && { error }) });
  const refuse = (status, error) => { res.status(status).json({ error }); return done(status, error); };

  const aborted = new AbortController();
  res.on("close", () => aborted.abort()); // the user interrupted: stop generating
  try {
    const settings = await getSettings();
    if (!settings.clientKeys.has(key)) return refuse(401, "Invalid client key");
    if (!settings.BAKBAK_API_KEY) return refuse(503, "Voice is not configured: set BAKBAK_API_KEY in the dashboard");
    if (typeof text !== "string" || !text.trim() || text.length > MAX_TEXT || !LANG.test(lang)) return refuse(400, "Need lang, and text of up to 600 characters");

    const signal = AbortSignal.any([aborted.signal, AbortSignal.timeout(60_000)]);
    for await (const pcm of synthesize({ text, lang, key: settings.BAKBAK_API_KEY, voiceId: settings.BAKBAK_VOICE_ID, signal, onVoice: (voice) => { model = voice.model; } })) {
      spoke = true;
      if (!res.headersSent) res.set({ "Content-Type": "application/octet-stream", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
      res.write(pcm);
    }
    res.end();
    await done(200);
  } catch (error) {
    if (aborted.signal.aborted) return done(499, "Interrupted");
    if (!(error instanceof VoiceError)) console.error(error);
    if (!res.headersSent) return refuse(502, error instanceof VoiceError ? error.message : "Speech failed");
    res.destroy(); // audio already started: the client sees a cut stream
    await done(502, error.message);
  } finally {
    if (spoke) addSpeechCost({ caller: `${key} ${req.ip}`, text, model });
  }
});
