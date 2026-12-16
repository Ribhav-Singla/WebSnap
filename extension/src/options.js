// The options page: edit the settings in chrome.storage.sync, and check that the server answers.
import { DEFAULTS, loadSettings } from "./settings.js";

const form = document.getElementById("form");
const status = document.getElementById("status");
const show = (text) => { status.textContent = text; };

loadSettings().then((s) => {
  for (const [key, value] of Object.entries(s)) if (form.elements[key]) form.elements[key].value = value;
});

function read() {
  const values = Object.fromEntries(new FormData(form));
  values.serverUrl = values.serverUrl.trim().replace(/\/+$/, "") || DEFAULTS.serverUrl;
  values.maxSteps = Math.max(1, Math.min(100, Number(values.maxSteps) || DEFAULTS.maxSteps));
  values.lang = values.lang.trim() || DEFAULTS.lang;
  values.wakeWord = values.wakeWord.trim();
  values.apiKey = values.apiKey.trim();
  return values;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  await chrome.storage.sync.set(read());
  show("Saved. Open tabs pick it up at once.");
});

// Ask the server for one step on a tiny made-up page.
document.getElementById("test").addEventListener("click", async () => {
  const { serverUrl, apiKey } = read();
  show("Testing…");
  const state = {
    url: "https://example.com/", title: "Test page", viewport: { w: 1200, h: 800 }, scroll: { x: 0, y: 0, height: 800 },
    popup: { open: false }, text: "Pricing", headings: [{ index: 1, level: 2, text: "Pricing" }],
    elements: [{ index: 1, role: "link", tag: "a", label: "Pricing", in_viewport: true }],
  };
  try {
    const response = await fetch(`${serverUrl}/act`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
      body: JSON.stringify({ goal: "open the pricing section", history: [], state }),
    });
    const body = await response.json().catch(() => ({}));
    show(response.ok ? `Works: the server answered ${body.operation} in ${body.latency_ms ?? "?"} ms.` : `Server answered ${response.status}: ${body.error || "error"}`);
  } catch (error) {
    show(`Could not reach ${serverUrl}: ${error.message}`);
  }
});
