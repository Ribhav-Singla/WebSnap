// Settings shared by the content script, the background worker and the options page (chrome.storage.sync).
export const DEFAULTS = {
  serverUrl: "https://web-snap-agent.vercel.app",
  apiKey: "",
  mode: "island", // "island": always-listening voice pill at the top; "bar": typed input at the bottom
  wakeWord: "",
  lang: "en-US",
  maxSteps: 25,
};

export const loadSettings = () => chrome.storage.sync.get(DEFAULTS);
