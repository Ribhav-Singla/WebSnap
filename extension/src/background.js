// Background worker.
// - Toolbar button / Alt+Shift+K: inject the agent into the current tab, or hide it if it is shown.
//   activeTab means the extension can only touch a tab when the user asks it to.
// - Sends the agent's requests to the server, so a page's own CSP or CORS rules cannot block them.
import { loadSettings } from "./settings.js";

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") chrome.runtime.openOptionsPage();
});

chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
  } catch {
    // Browser pages (chrome://, the web store, the new tab page) cannot be scripted.
    chrome.action.setBadgeBackgroundColor({ color: "#dc2626", tabId: tab.id });
    chrome.action.setBadgeText({ text: "!", tabId: tab.id });
    chrome.action.setTitle({ title: "Rivkit cannot run on this page", tabId: tab.id });
    setTimeout(() => chrome.action.setBadgeText({ text: "", tabId: tab.id }), 3000);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "rivkit-fetch" || sender.id !== chrome.runtime.id) return;
  (async () => {
    const { serverUrl } = await loadSettings();
    // Only ever talk to the configured agent server.
    if (!message.url.startsWith(serverUrl.replace(/\/$/, "") + "/")) {
      return sendResponse({ error: "Request blocked: not the configured agent server." });
    }
    // Shown in chrome://extensions -> Rivkit -> "service worker" (not in the page's DevTools).
    const started = Date.now();
    let goal = "";
    try { goal = JSON.parse(message.body).goal; } catch {}
    console.log(`[rivkit] → ${message.method} ${message.url} "${goal}"`);
    try {
      const response = await fetch(message.url, { method: message.method, headers: message.headers, body: message.body });
      const text = await response.text();
      console.log(`[rivkit] ← ${response.status} in ${Date.now() - started} ms: ${text.slice(0, 200)}`);
      sendResponse({ ok: response.ok, status: response.status, text });
    } catch (error) {
      console.warn(`[rivkit] ✕ failed after ${Date.now() - started} ms: ${error.message}`);
      sendResponse({ error: `Could not reach the agent server (${serverUrl}): ${error.message}` });
    }
  })();
  return true; // the response is sent asynchronously
});
