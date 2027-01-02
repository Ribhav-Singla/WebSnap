import { useEffect, useRef, useState } from "react";
import { useAgent } from "../useAgent.js";
import { colors } from "../styles.js";
import human from "../../../assets/human_avatar.svg";
import bear from "../../../assets/bear_avatar.svg";
import { listen } from "../voice/listen.js";
import { speak } from "../voice/speak.js";
import { phrase } from "../voice/phrases.js";

// <AvatarAgent serverUrl="..." apiKey="pk_..." lang="hi-IN" variant="bear" width={80} height={120} />
// MicAgent with a character instead of the mic button. Click it and speak; it does the task, then says what it did.
// variant is "human" (default) or "bear". width and height take a number (px) or any CSS length.
const KEYFRAMES = `@keyframes rivkit-glow{from{filter:drop-shadow(0 0 2px var(--rivkit-glow))}to{filter:drop-shadow(0 0 10px var(--rivkit-glow))}}
@keyframes rivkit-float{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`;
const PICTURES = { human, bear };
const CLEAR_MS = 5000; // how long the reply stays after it was spoken
const TURNS = 4; // earlier turns the agent remembers, so an answer to its question makes sense

const LABELS = { idle: "Speak a command", opening: "Cancel", listening: "Stop listening", thinking: "Cancel", running: "Stop", speaking: "Interrupt and speak" };
const COLORS = { idle: "transparent", opening: colors.muted, listening: colors.danger, thinking: colors.primary, running: colors.primary, speaking: colors.success };
const HINTS = { opening: "Starting mic…", listening: "Listening…", thinking: "Got it…", running: "Working…" };

export function AvatarAgent({ serverUrl, apiKey, maxSteps, lang = "en-US", variant = "human", width = 80, height = 120, className, style }) {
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
        style={{ "--rivkit-glow": COLORS[phase], width, height, padding: 0, border: "none", background: "none", cursor: "pointer", filter: "drop-shadow(0 0 5px var(--rivkit-glow))", animation: pulsing ? "rivkit-glow .6s ease-in-out infinite alternate" : "none" }}>
        <img src={PICTURES[variant] || human} alt="" draggable={false} style={{ display: "block", width: "100%", height: "100%", objectFit: "contain", objectPosition: "bottom" }} />
      </button>
    </div>
  );
}
