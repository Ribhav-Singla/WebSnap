// Bakbak (https://docs.litwizlabs.com): speech to text and text to speech. Only the server has the key.
const BASE = "https://hub.getraya.app";

export class VoiceError extends Error {}

const baseLang = (lang) => lang.toLowerCase().split("-")[0];

async function call(path, key, init = {}) {
  let response;
  try {
    response = await fetch(BASE + path, { ...init, headers: { ...init.headers, "X-API-Key": key } });
  } catch (error) {
    throw new VoiceError(`Could not reach Bakbak: ${error.message}`);
  }
  if (!response.ok) throw new VoiceError(`Bakbak returned HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`);
  return response;
}

// Wraps 16-bit mono PCM in a WAV header.
function wav(pcm, sampleRate) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(sampleRate, 24); h.writeUInt32LE(sampleRate * 2, 28);
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

export async function transcribe({ pcm, sampleRate, lang, key }) {
  const form = new FormData();
  form.append("file", new Blob([wav(pcm, sampleRate)], { type: "audio/wav" }), "speech.wav");
  form.append("language", baseLang(lang));
  const response = await call("/transcribe", key, { method: "POST", body: form, signal: AbortSignal.timeout(30_000) });
  const result = await response.json();
  if (result.status !== "success") throw new VoiceError("Bakbak could not transcribe the audio.");
  return (result.transcript || "").trim();
}

// The voice list rarely changes, so keep it for an hour.
let voices, voicesKey, voicesAt = 0;
async function listVoices(key) {
  if (!voices || voicesKey !== key || Date.now() - voicesAt > 3_600_000) {
    const response = await call("/v1/voices", key, { signal: AbortSignal.timeout(10_000) });
    voices = (await response.json()).voices || [];
    voicesKey = key;
    voicesAt = Date.now();
  }
  return voices;
}

// The preferred voice if it speaks the language, else the first that does: en-US -> en-us, en, then any en-*.
async function pickVoice(lang, key, preferred) {
  const wanted = lang.toLowerCase(), base = baseLang(lang);
  const speaks = (await listVoices(key)).filter((v) => baseLang(v.language) === base);
  const voice = speaks.find((v) => v.id === preferred) || speaks.find((v) => v.language === wanted)
    || speaks.find((v) => v.language === base) || speaks[0];
  if (!voice) throw new VoiceError(`Bakbak has no voice for ${lang}.`);
  return voice;
}

// Yields 16-bit 24 kHz mono PCM buffers as Bakbak generates them. onVoice(voice) gets the chosen voice: its model sets the price.
export async function* speak({ text, lang, key, voiceId, signal, onVoice }) {
  const voice = await pickVoice(lang, key, voiceId);
  onVoice?.(voice);
  const response = await call("/v1/text-to-speech/stream", key, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text, voice_id: voice.id, model: voice.model, language: voice.language,
      output_format: { container: "raw", encoding: "pcm_s16le", sample_rate: 24000 },
    }),
    signal,
  });
  let pending = "";
  const decoder = new TextDecoder();
  for await (const bytes of response.body) {
    pending += decoder.decode(bytes, { stream: true });
    const lines = pending.split(/\r?\n/);
    pending = lines.pop();
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const event = JSON.parse(line.slice(5));
      if (event.type === "chunk") yield Buffer.from(event.data, "base64");
      else if (event.type === "done") return;
      else throw new VoiceError(`Bakbak stream error: ${JSON.stringify(event).slice(0, 300)}`);
    }
  }
  throw new VoiceError("Bakbak ended the audio early.");
}
