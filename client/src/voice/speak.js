// Plays the server's /speak audio while it is still arriving. Resolves when playback ends or signal aborts. No React.
const RATE = 24000;

export async function speak({ context, serverUrl, apiKey, lang, text, signal }) {
  const playing = new Set();
  const silence = () => playing.forEach((source) => source.stop());
  signal.addEventListener("abort", silence, { once: true });
  try {
    const response = await fetch(`${serverUrl.replace(/\/$/, "")}/speak`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ text, lang }),
      signal,
    });
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || `Voice server returned ${response.status}`);

    const reader = response.body.getReader();
    let rest = new Uint8Array(0), startAt = 0, ended = Promise.resolve();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const bytes = new Uint8Array(rest.length + value.length);
      bytes.set(rest);
      bytes.set(value, rest.length);
      const count = bytes.length >> 1; // a chunk may end halfway through a sample
      rest = bytes.slice(count * 2);
      if (!count) continue;

      const view = new DataView(bytes.buffer);
      const buffer = context.createBuffer(1, count, RATE);
      const channel = buffer.getChannelData(0);
      for (let i = 0; i < count; i++) channel[i] = view.getInt16(i * 2, true) / 32768;

      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      startAt = Math.max(startAt, context.currentTime + 0.1);
      source.start(startAt);
      startAt += buffer.duration;
      playing.add(source);
      ended = new Promise((resolve) => { source.onended = () => { playing.delete(source); resolve(); }; });
    }
    await ended;
  } catch (e) {
    if (!signal.aborted) throw e;
  } finally {
    signal.removeEventListener("abort", silence);
  }
}
