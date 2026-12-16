// Injected into a tab when the user clicks the toolbar button (or presses Alt+Shift+K).
// The first injection shows the agent; each later one toggles it off / on.
// The UI lives in a shadow root on <html>, so the page's CSS cannot reach it, and the host element carries
// data-agent-ignore, so the agent never reads its own UI.
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { DynamicIsland, AgentBar } from "../../client/src/index.js";
import { DEFAULTS, loadSettings } from "./settings.js";

// fetch() through the background worker. Returns the parts of a Response that runAgent uses.
function backgroundFetch(url, { method = "GET", headers, body, signal } = {}) {
  return new Promise((resolve, reject) => {
    const aborted = () => reject(new DOMException("The run was stopped", "AbortError"));
    if (signal?.aborted) return aborted();
    signal?.addEventListener("abort", aborted, { once: true });
    chrome.runtime.sendMessage({ type: "rivkit-fetch", url, method, headers, body }, (res) => {
      signal?.removeEventListener("abort", aborted);
      if (chrome.runtime.lastError || !res) return reject(new Error(chrome.runtime.lastError?.message || "The extension did not answer. Reload the page and try again."));
      if (res.error) return reject(new Error(res.error));
      resolve({
        ok: res.ok,
        status: res.status,
        json: async () => {
          try { return JSON.parse(res.text); } catch { throw new Error(`Agent server returned ${res.status}: ${res.text.slice(0, 200)}`); }
        },
      });
    });
  });
}

function App() {
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    loadSettings().then(setSettings);
    const changed = (changes, area) => { if (area === "sync") loadSettings().then(setSettings); };
    chrome.storage.onChanged.addListener(changed);
    return () => chrome.storage.onChanged.removeListener(changed);
  }, []);

  if (!settings) return null;
  const common = {
    serverUrl: settings.serverUrl || DEFAULTS.serverUrl,
    apiKey: settings.apiKey || undefined,
    maxSteps: Number(settings.maxSteps) || DEFAULTS.maxSteps,
    fetch: backgroundFetch,
  };

  if (settings.mode === "bar") {
    return (
      <div style={{ position: "fixed", left: "50%", bottom: 20, transform: "translateX(-50%)", width: "min(560px, calc(100vw - 24px))", zIndex: 2147483000, boxShadow: "0 10px 40px rgba(0,0,0,.18)", borderRadius: 12 }}>
        <AgentBar {...common} placeholder="What should I do on this page?" />
      </div>
    );
  }
  // key: a new wake word or language restarts the microphone with it.
  return <DynamicIsland key={`${settings.wakeWord}|${settings.lang}`} {...common} lang={settings.lang} wakeWord={settings.wakeWord || undefined} />;
}

function mount() {
  const host = document.createElement("rivkit-agent");
  host.setAttribute("data-agent-ignore", "");
  host.style.all = "initial";
  const container = document.createElement("div");
  host.attachShadow({ mode: "open" }).appendChild(container);
  document.documentElement.appendChild(host);
  const root = createRoot(container);
  root.render(<App />);
  return () => { root.unmount(); host.remove(); }; // unmounting also stops the microphone
}

if (globalThis.__rivkitToggle) {
  globalThis.__rivkitToggle();
} else {
  let unmount = mount();
  globalThis.__rivkitToggle = () => {
    if (unmount) { unmount(); unmount = null; } else unmount = mount();
  };
}
