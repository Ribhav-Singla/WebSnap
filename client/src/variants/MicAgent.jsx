import { useEffect, useRef, useState } from "react";
import { useAgent } from "../useAgent.js";
import { colors } from "../styles.js";
import { listen } from "../voice/listen.js";
import { speak } from "../voice/speak.js";
import { phrase } from "../voice/phrases.js";

// <MicAgent serverUrl="..." apiKey="pk_..." lang="hi-IN" />
// A mic button fixed at the bottom right. Click and speak; your words float above the button.
// When you stop speaking the actions are performed, then the agent says what it did and asks an open question.
// The mic is off from the moment you stop speaking: click to answer. Click during a run to stop it.
const KEYFRAMES = `@keyframes rivkit-pulse{0%{box-shadow:0 0 0 0 var(--rivkit-pulse)}100%{box-shadow:0 0 0 18px transparent}}
@keyframes rivkit-float{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`;
const CLEAR_MS = 5000; // how long the reply stays after it was spoken
const TURNS = 4; // earlier turns the agent remembers, so an answer to its question makes sense

const LABELS = { idle: "Speak a command", opening: "Cancel", listening: "Stop listening", thinking: "Cancel", running: "Stop", speaking: "Interrupt and speak" };
const COLORS = { idle: colors.text, opening: colors.muted, listening: colors.danger, thinking: colors.primary, running: colors.primary, speaking: colors.success };
const HINTS = { opening: "Starting mic…", listening: "Listening…", thinking: "Got it…", running: "Working…" };

export function MicAgent({ serverUrl, apiKey, maxSteps, lang = "en-US", className, style }) {
  const { run, stop } = useAgent({ serverUrl, apiKey, maxSteps });
  const [phase, setPhase] = useState("idle"); // idle | opening | listening | thinking | running | speaking
  const [text, setText] = useState("");
  const context = useRef(null); // one AudioContext for the mic and the reply
  const turn = useRef(null); // AbortController of the current turn
  const finish = useRef(null); // ends the recording early
  const conversation = useRef([]);
  const stopRun = useRef(stop);
  stopRun.current = stop;

  useEffect(() => () => {
    turn.current?.abort();
    stopRun.current();
    context.current?.close();
    context.current = null;
  }, []);

  async function startTurn() {
    turn.current?.abort(); // silences a reply that is still being spoken
    const { signal } = (turn.current = new AbortController());
    const show = (next, words) => {
      if (signal.aborted) return;
      setPhase(next);
      if (words !== undefined) setText(words);
    };
    show("opening", "");
    try {
      // Created and resumed inside the click, so the browser lets the reply play later.
      context.current ||= new (window.AudioContext || window.webkitAudioContext)();
      const audio = { context: context.current, serverUrl, apiKey, lang, signal };
      await audio.context.resume();

      const goal = await listen({ ...audio, finish, onOpen: () => show("listening"), onText: (words) => show("listening", words), onStopped: () => show("thinking") });
      if (signal.aborted) return;
      if (!goal.trim()) return show("idle", "");

      show("running", goal);
      const result = await run(goal, { voice: { lang }, conversation: conversation.current });
      if (signal.aborted) return;
      if (!result || result.status === "stopped") return show("idle", "");
      if (result.error) console.error("rivkit:", result.error);

      const reply = result.say ? { text: result.say, speakable: true } : phrase(result.status, lang);
      conversation.current = [...conversation.current, { user: goal, agent: reply.text }].slice(-TURNS);
      show("speaking", reply.text);
      if (reply.speakable) {
        // The work is done either way, so a failed voice only costs the sound: the text is on screen.
        await speak({ ...audio, text: reply.text }).catch((e) => console.error("rivkit:", e.message));
      }
      show("idle");
    } catch (e) {
      show("idle", e.message);
    }
    setTimeout(() => show("idle", ""), CLEAR_MS);
  }

  function onClick() {
    if (phase === "listening") return finish.current?.(); // sends what was said so far
    if (phase === "opening" || phase === "thinking") {
      turn.current.abort();
      setPhase("idle");
      return setText("");
    }
    if (phase === "running") return stop();
    startTurn();
  }

  const shown = text || HINTS[phase];
  const pulsing = phase === "listening" || phase === "speaking";

  return (
    <div data-agent-ignore="" className={className}
      style={{ position: "fixed", right: 24, bottom: 24, zIndex: 2147483000, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 10, fontFamily: "system-ui, -apple-system, sans-serif", fontSize: 14, ...style }}>
      <style>{KEYFRAMES}</style>
      <div role="status">
        {shown && (
          <div style={{ maxWidth: 320, padding: "8px 12px", borderRadius: 12, background: "rgba(17,24,39,.9)", color: "#fff", boxShadow: "0 4px 14px rgba(0,0,0,.2)", animation: "rivkit-float .2s ease-out" }}>
            {shown}
          </div>
        )}
      </div>
      <button type="button" onClick={onClick} aria-label={LABELS[phase]} data-phase={phase}
        style={{ "--rivkit-pulse": COLORS[phase], width: 56, height: 56, borderRadius: "50%", border: "none", cursor: "pointer", background: COLORS[phase], color: "#fff", display: "grid", placeItems: "center", boxShadow: "0 4px 14px rgba(0,0,0,.25)", animation: pulsing ? "rivkit-pulse 1s ease-out infinite" : "none" }}>
        {phase === "running" || phase === "thinking" ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2" /></svg>
        ) : phase === "speaking" ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 10v4M9 7v10M13 4v16M17 8v8M21 11v2" /></svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
        )}
      </button>
    </div>
  );
}
