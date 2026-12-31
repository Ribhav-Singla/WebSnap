// Streams the microphone to the server's /listen socket until the user stops talking. No React.
const RATE = 16000;
const SILENCE_MS = 1500; // this much quiet after speech ends the recording
const NO_SPEECH_MS = 8000; // give up if nothing is said
const MAX_MS = 30000;

// Resolves to the transcript ("" if nothing was said). onText(text) gets the words so far.
// onOpen() runs when the microphone really is open, onStopped() when it closes, before the final transcript arrives.
// finish.current is set to a function that ends the recording early and sends it.
export async function listen({ context, serverUrl, apiKey, lang, signal, onOpen, onText, onStopped, finish }) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Microphone is not available. Use a recent browser over https.");
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (e) {
    throw new Error(e.name === "NotAllowedError" ? "Microphone permission was denied." : `Microphone error: ${e.message}`);
  }
  const closeMic = () => stream.getTracks().forEach((t) => t.stop());
  if (signal.aborted) { closeMic(); return ""; }

  const socket = new WebSocket(`${new URL(serverUrl, location.href).href.replace(/^http/, "ws").replace(/\/$/, "")}/listen`);
  const waiting = [JSON.stringify({ type: "start", key: apiKey, lang })]; // sent once the socket opens
  const send = (data) => (socket.readyState === WebSocket.OPEN ? socket.send(data) : waiting.push(data));
  socket.onopen = () => waiting.splice(0).forEach((data) => socket.send(data));

  // ScriptProcessor is deprecated but, unlike an AudioWorklet, needs no separate file and works under a strict CSP.
  const source = context.createMediaStreamSource(stream);
  const processor = context.createScriptProcessor(2048, 1, 1);
  let recording = true;
  function closeRecording() {
    if (!recording) return;
    recording = false;
    processor.onaudioprocess = null;
    source.disconnect();
    processor.disconnect();
    closeMic();
    finish.current = null;
  }

  let timer;
  try {
    return await new Promise((resolve, reject) => {
      const end = () => {
        if (!recording) return;
        closeRecording();
        onStopped?.();
        send(JSON.stringify({ type: "end" }));
        timer = setTimeout(() => reject(new Error("The server took too long to transcribe.")), 40000);
      };
      finish.current = end;
      signal.addEventListener("abort", () => resolve(""), { once: true });

      socket.onmessage = (e) => {
        const message = JSON.parse(e.data);
        if (message.type === "partial") onText?.(message.text);
        if (message.type === "final") resolve(message.text);
        if (message.type === "error") reject(new Error(message.error));
      };
      socket.onclose = () => reject(new Error("Could not reach the voice server."));

      const toPcm = resampler(context.sampleRate);
      const started = performance.now();
      let noise = 0.01, spoke = false, lastVoice = started;
      processor.onaudioprocess = (e) => {
        const input = e.inputBuffer.getChannelData(0);
        send(toPcm(input));

        // Loud compared with the room's background level counts as speech.
        const level = Math.sqrt(input.reduce((sum, x) => sum + x * x, 0) / input.length);
        noise = level < noise ? level : noise * 1.01;
        const now = performance.now();
        if (level > Math.min(0.05, Math.max(0.01, noise * 3))) { spoke = true; lastVoice = now; }
        if (!spoke && now - started > NO_SPEECH_MS) resolve("");
        else if ((spoke && now - lastVoice > SILENCE_MS) || now - started > MAX_MS) end();
      };
      source.connect(processor);
      processor.connect(context.destination); // it only runs when connected; its output is silent
      onOpen?.();
    });
  } finally {
    clearTimeout(timer);
    closeRecording();
    socket.onclose = socket.onmessage = null;
    socket.close();
  }
}

// Float samples at the device rate -> 16-bit PCM at 16 kHz, averaging the samples each output covers.
function resampler(from) {
  const step = from / RATE;
  let rest = new Float32Array(0), position = 0;
  return (input) => {
    const samples = new Float32Array(rest.length + input.length);
    samples.set(rest);
    samples.set(input, rest.length);
    const out = [];
    while (position + step <= samples.length) {
      const first = Math.floor(position), last = Math.max(first + 1, Math.floor(position + step));
      let sum = 0;
      for (let i = first; i < last; i++) sum += samples[i];
      out.push(Math.max(-1, Math.min(1, sum / (last - first))) * 32767);
      position += step;
    }
    const used = Math.floor(position);
    rest = samples.slice(used);
    position -= used;
    return Int16Array.from(out).buffer;
  };
}
