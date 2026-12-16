import { useEffect, useRef, useState } from "react";
import { useAgent } from "../useAgent.js";
import { colors, statusColors } from "../styles.js";
import { useClearAfterRun } from "./useClearAfterRun.js";

// <MicAgent serverUrl="..." apiKey="pk_..." />
// A mic button fixed at the bottom right. Click, speak; the words float above the button while you talk.
// When you stop speaking the goal is sent. The text disappears 3 s after the run ends.
// Click during a run to stop it. Uses the browser's Web Speech API (Chrome, Edge, Safari).
const KEYFRAMES = `@keyframes rivkit-pulse{0%{box-shadow:0 0 0 0 rgba(220,38,38,.5)}100%{box-shadow:0 0 0 18px rgba(220,38,38,0)}}
@keyframes rivkit-float{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`;

const Recognition = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);

export function MicAgent({ serverUrl, apiKey, maxSteps, fetch, lang = "en-US", className, style }) {
  const { status, error, running, run, stop } = useAgent({ serverUrl, apiKey, maxSteps, fetch });
  const [listening, setListening] = useState(false);
  const [text, setText] = useState("");
  const recognition = useRef(null);

  useClearAfterRun(status, () => setText(""));
  useEffect(() => () => recognition.current?.abort(), []);

  function listen() {
    if (!Recognition) return setText("Voice input is not supported in this browser.");
    const r = new Recognition();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false; // ends by itself when the user stops speaking
    let heard = "";
    r.onresult = (e) => {
      heard = Array.from(e.results, (res) => res[0].transcript).join("");
      setText(heard);
    };
    r.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") setText(`Mic error: ${e.error}`); };
    r.onend = () => {
      setListening(false);
      if (heard.trim()) run(heard);
    };
    recognition.current = r;
    setText("");
    setListening(true);
    r.start();
  }

  function onClick() {
    if (running) return stop();
    if (listening) return recognition.current?.stop(); // sends what was heard so far
    listen();
  }

  const shown = text || (running ? "Working…" : "");
  const bg = listening ? colors.danger : running ? colors.primary : colors.text;

  return (
    <div data-agent-ignore="" className={className}
      style={{ position: "fixed", right: 24, bottom: 24, zIndex: 2147483000, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 10, fontFamily: "system-ui, -apple-system, sans-serif", fontSize: 14, ...style }}>
      <style>{KEYFRAMES}</style>
      {shown && (
        <div style={{ maxWidth: 320, padding: "8px 12px", borderRadius: 12, background: "rgba(17,24,39,.9)", color: "#fff", boxShadow: "0 4px 14px rgba(0,0,0,.2)", animation: "rivkit-float .2s ease-out" }}>
          {shown}
          {status !== "idle" && status !== "running" && (
            <div style={{ marginTop: 4, fontSize: 12, color: statusColors[status] ? "#fff" : colors.faint, opacity: 0.8, textTransform: "capitalize" }}>
              {status}{error && `: ${error}`}
            </div>
          )}
        </div>
      )}
      <button type="button" onClick={onClick} aria-label={running ? "Stop" : listening ? "Stop listening" : "Speak a command"}
        style={{ width: 56, height: 56, borderRadius: "50%", border: "none", cursor: "pointer", background: bg, color: "#fff", display: "grid", placeItems: "center", boxShadow: "0 4px 14px rgba(0,0,0,.25)", animation: listening ? "rivkit-pulse 1s ease-out infinite" : "none" }}>
        {running ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2" /></svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
        )}
      </button>
    </div>
  );
}
