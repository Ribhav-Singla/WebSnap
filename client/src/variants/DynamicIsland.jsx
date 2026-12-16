import { useEffect, useRef, useState } from "react";
import { useAgent } from "../useAgent.js";
import { useClearAfterRun } from "./useClearAfterRun.js";

// <DynamicIsland serverUrl="..." apiKey="pk_..." />
// A black pill at the top centre of the page, like the iPhone's Dynamic Island. It listens all the time:
// say "open the pricing section" or "sign me up as Asha" and it runs the command on the page.
//   compact pill (listening)  ->  widens to show what you are saying  ->  grows to show each step
//   ->  shows the result for 3 s  ->  shrinks back to the pill.
// Say "stop" (or tap it) during a run to cancel. Tap it when idle to turn listening off or on.
// wakeWord="hey site" makes it act only on sentences that start with those words.
// Uses the browser's Web Speech API (Chrome, Edge, Safari).
const Recognition = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
const STOP_WORDS = /^(stop|cancel|never ?mind|abort)\b/i;

const KEYFRAMES = `
@keyframes rivkit-island-bar{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
@keyframes rivkit-island-dot{0%{box-shadow:0 0 0 0 rgba(52,211,153,.7)}100%{box-shadow:0 0 0 7px rgba(52,211,153,0)}}
@keyframes rivkit-island-spin{to{transform:rotate(360deg)}}
@keyframes rivkit-island-in{from{opacity:0;filter:blur(4px);transform:scale(.96)}to{opacity:1;filter:none;transform:none}}`;

// Shape per mode. The spring curve overshoots a little, which gives the "island" bounce.
const SIZES = {
  off: { width: 150, height: 36, radius: 18 },
  idle: { width: 124, height: 36, radius: 18 },
  hearing: { width: 360, height: 58, radius: 29 },
  running: { width: 380, height: 84, radius: 32 },
  result: { width: 340, height: 58, radius: 29 },
};
const SPRING = "cubic-bezier(.32,1.35,.45,1)";
const normalize = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();

// One step as a short phrase for the island.
function describeStep(step) {
  if (!step) return "Reading the page…";
  const target = (step.target || "").replace(/^\[\d+\]\s*/, "");
  switch (step.operation) {
    case "CLICK": return `Clicked ${target}`;
    case "TYPE_TEXT": return `Typed "${step.text}"${target ? ` in ${target}` : ""}`;
    case "SELECT": return `Chose ${step.text}${target ? ` in ${target}` : ""}`;
    case "SCROLL_TO": return `Went to ${target}`;
    case "PRESS_ENTER": return `Pressed Enter${target ? ` in ${target}` : ""}`;
    case "SCROLL_DOWN": return "Scrolled down";
    case "SCROLL_UP": return "Scrolled up";
    case "WAIT": return "Waiting for the page…";
    default: return step.reason || step.operation;
  }
}

const RESULT = {
  done: { icon: "✓", color: "#34d399", text: "Done" },
  blocked: { icon: "!", color: "#fbbf24", text: "Couldn't do that here" },
  stopped: { icon: "■", color: "#9ca3af", text: "Stopped" },
  error: { icon: "×", color: "#f87171", text: "Something went wrong" },
};

export function DynamicIsland({ serverUrl, apiKey, maxSteps, fetch, lang = "en-US", wakeWord, autoStart = true, top = 12, className, style }) {
  const { status, steps, error, running, run, stop } = useAgent({ serverUrl, apiKey, maxSteps, fetch });
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState(""); // words being spoken right now
  const [goal, setGoal] = useState(""); // the command being run, or that just ran
  const [note, setNote] = useState(""); // a short message, e.g. mic blocked
  const recognition = useRef(null);
  const wanted = useRef(false); // listening should continue (restart after the browser ends it)
  const onFinal = useRef(() => {});

  useClearAfterRun(status, () => setGoal(""));

  // The latest handler for a finished sentence, so the long-lived recognizer never sees stale state.
  onFinal.current = (sentence) => {
    setHeard("");
    if (running) {
      if (STOP_WORDS.test(normalize(sentence))) stop();
      return;
    }
    let command = sentence.trim();
    if (wakeWord) {
      const wake = normalize(wakeWord), said = normalize(command);
      if (!said.startsWith(wake)) return; // not addressed to the island
      command = said.slice(wake.length).trim();
    }
    if (!command || STOP_WORDS.test(normalize(command))) return;
    setNote("");
    setGoal(command);
    run(command);
  };

  function startListening() {
    if (!Recognition) { setNote("Voice isn't supported in this browser"); return; }
    wanted.current = true;
    const r = new Recognition();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let interim = "", final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const text = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += text; else interim += text;
      }
      setHeard(interim);
      if (final.trim()) onFinal.current(final);
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        wanted.current = false;
        setNote("Microphone blocked. Tap to try again");
      } else if (e.error === "audio-capture") {
        wanted.current = false;
        setNote("No microphone found");
      }
    };
    const startedAt = Date.now();
    r.onend = () => {
      setListening(false);
      setHeard("");
      // Browsers end recognition after silence or a while; keep it going. If it ended at once
      // (network error, tab in the background), wait longer so it does not restart in a tight loop.
      const delay = Date.now() - startedAt < 1500 ? 3000 : 250;
      if (wanted.current) setTimeout(() => { if (wanted.current && recognition.current === r) startListening(); }, delay);
    };
    recognition.current = r;
    try {
      r.start();
      setListening(true);
      setNote("");
    } catch {
      setListening(false);
    }
  }

  function stopListening() {
    wanted.current = false;
    recognition.current?.abort();
    recognition.current = null;
    setListening(false);
    setHeard("");
  }

  useEffect(() => {
    if (autoStart) startListening();
    return () => { wanted.current = false; recognition.current?.abort(); };
  }, []);

  function onClick() {
    if (running) return stop();
    if (listening || wanted.current) return stopListening();
    startListening();
  }

  const finished = !running && goal && status !== "idle" && status !== "running";
  const mode = running ? "running" : heard ? "hearing" : finished ? "result" : listening ? "idle" : "off";
  const size = SIZES[mode];
  const result = RESULT[status] || { icon: "■", color: "#9ca3af", text: status };
  const lastStep = steps[steps.length - 1];
  const label = running ? "Stop the command" : listening ? "Listening. Tap to turn the microphone off" : "Tap to start listening";

  return (
    <div data-agent-ignore="" className={className}
      style={{ position: "fixed", top, left: "50%", transform: "translateX(-50%)", zIndex: 2147483000, fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif", ...style }}>
      <style>{KEYFRAMES}</style>
      <button type="button" onClick={onClick} aria-label={label} title={note || label}
        style={{
          width: size.width, height: size.height, borderRadius: size.radius, maxWidth: "calc(100vw - 24px)",
          display: "block", padding: 0, border: "none", cursor: "pointer", overflow: "hidden", textAlign: "left",
          background: "#000", color: "#fff", boxShadow: "0 8px 30px rgba(0,0,0,.28), inset 0 0 0 1px rgba(255,255,255,.06)",
          transition: `width .5s ${SPRING}, height .5s ${SPRING}, border-radius .5s ${SPRING}`,
        }}>
        <div key={mode} role="status" aria-live="polite"
          style={{ height: "100%", display: "flex", alignItems: "center", gap: 10, padding: mode === "running" ? "0 14px 0 18px" : "0 16px", animation: "rivkit-island-in .35s ease-out" }}>
          {mode === "off" && <>
            <MicIcon off />
            <span style={{ fontSize: 13, color: "#d1d5db", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{note || "Tap to listen"}</span>
          </>}

          {mode === "idle" && <>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#34d399", animation: "rivkit-island-dot 1.6s ease-out infinite", flex: "none" }} />
            <span style={{ flex: 1 }} />
            <Wave />
          </>}

          {mode === "hearing" && <>
            <Wave active />
            <span style={{ flex: 1, fontSize: 15, lineHeight: 1.3, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{heard}</span>
          </>}

          {mode === "running" && <>
            <span style={{ width: 22, height: 22, flex: "none", borderRadius: "50%", border: "2.5px solid rgba(255,255,255,.18)", borderTopColor: "#60a5fa", animation: "rivkit-island-spin .8s linear infinite" }} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 15, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{goal}</span>
              <span style={{ display: "block", marginTop: 3, fontSize: 13, color: "#9ca3af", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {steps.length ? `${steps.length}. ` : ""}{describeStep(lastStep)}
              </span>
            </span>
            <span aria-hidden="true" style={{ width: 30, height: 30, flex: "none", borderRadius: "50%", background: "rgba(255,255,255,.14)", display: "grid", placeItems: "center" }}>
              <svg width="11" height="11" viewBox="0 0 12 12"><rect width="12" height="12" rx="2.5" fill="#fff" /></svg>
            </span>
          </>}

          {mode === "result" && <>
            <span style={{ width: 24, height: 24, flex: "none", borderRadius: "50%", background: result.color, color: "#000", display: "grid", placeItems: "center", fontSize: 13, fontWeight: 800 }}>{result.icon}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: result.color }}>{result.text}</span>
              <span style={{ display: "block", fontSize: 12, color: "#9ca3af", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {status === "error" ? error : goal}
              </span>
            </span>
          </>}
        </div>
      </button>
    </div>
  );
}

function Wave({ active = false }) {
  return (
    <span aria-hidden="true" style={{ display: "flex", alignItems: "center", gap: 2.5, height: 16, flex: "none" }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} style={{
          width: 3, height: active ? 16 : 10, borderRadius: 2, background: active ? "#34d399" : "rgba(255,255,255,.55)",
          transformOrigin: "center", animation: `rivkit-island-bar ${active ? 0.6 : 1.4}s ease-in-out ${i * 0.12}s infinite`,
        }} />
      ))}
    </span>
  );
}

function MicIcon({ off }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={off ? "#9ca3af" : "#fff"} strokeWidth="2" strokeLinecap="round" style={{ flex: "none" }}>
      <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
      {off && <path d="M3 3l18 18" />}
    </svg>
  );
}
