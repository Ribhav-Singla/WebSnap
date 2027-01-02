"use client";

import { useRef, useState } from "react";
import { AgentBar, AvatarAgent, MicAgent, SearchAgent } from "rivkit";
import { API_KEY, SERVER_URL } from "../lib/config";
import { SCENES } from "../lib/demo";
import { DemoApp } from "./DemoApp";

const WIDGETS = [
  { id: "bar", name: "AgentBar", hint: "Shows every step the agent takes." },
  { id: "search", name: "SearchAgent", hint: "A compact bar. Press Enter to run, Esc to stop." },
  { id: "mic", name: "MicAgent", hint: "Click the microphone in the bottom-right corner and speak. It does the task, then tells you what it did." },
  { id: "avatar", name: "AvatarAgent", hint: "Click the character in the bottom-right corner and speak. It works like MicAgent." },
];
const agent = { serverUrl: SERVER_URL, apiKey: API_KEY, maxSteps: 20 };

export function Playground() {
  const [widget, setWidget] = useState("bar");
  const [scene, setScene] = useState("signup");
  const [lang, setLang] = useState("en-IN");
  const [round, setRound] = useState(0); // changing it remounts the demo and the widget, which clears both
  const [variant, setVariant] = useState("human");
  const slot = useRef(null);
  const active = WIDGETS.find((w) => w.id === widget);
  const spoken = widget === "mic" || widget === "avatar";

  // rivkit keeps running after its widget unmounts, so press its Stop button first.
  function stopRun() {
    [...slot.current.querySelectorAll("button")]
      .find((b) => b.getAttribute("aria-label") === "Stop" || b.textContent === "Stop")?.click();
  }

  // Puts an example into the widget's own input, as if the visitor had typed it.
  function fill(prompt) {
    const input = slot.current.querySelector("input");
    if (!input || input.disabled || input.readOnly) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, prompt);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus({ preventScroll: true });
  }

  return (
    <div className="playground">
      {/* data-agent-ignore: the agent should only see the demo app, not these controls. */}
      <div className="card controls" data-agent-ignore="">
        <div className="card-head"><h2><i>01</i>Agent</h2><span className="meta">React widget</span></div>
        <div className="segmented" role="group" aria-label="Widget">
          {WIDGETS.map((w) => (
            <button key={w.id} type="button" aria-pressed={widget === w.id}
              onClick={() => { if (w.id !== widget) { stopRun(); setWidget(w.id); } }}>
              {w.name}
            </button>
          ))}
        </div>
        <p className="muted">{active.hint}</p>
        <div className="widget" ref={slot} key={`${widget}-${round}`}>
          {widget === "bar" && <AgentBar {...agent} />}
          {widget === "search" && <SearchAgent {...agent} />}
          {widget === "mic" && <MicAgent {...agent} key={lang} lang={lang} />}
          {widget === "avatar" && <AvatarAgent {...agent} key={lang} lang={lang} variant={variant} />}
        </div>
        {widget === "avatar" && (
          <div className="segmented" role="group" aria-label="Character">
            {[["human", "Human"], ["bear", "Bear"]].map(([id, name]) => (
              <button key={id} type="button" aria-pressed={variant === id} onClick={() => setVariant(id)}>{name}</button>
            ))}
          </div>
        )}
        {spoken && (
          <div className="segmented" role="group" aria-label="Spoken language">
            {[["en-IN", "English"], ["hi-IN", "हिन्दी"]].map(([code, name]) => (
              <button key={code} type="button" aria-pressed={lang === code} onClick={() => { stopRun(); setLang(code); }}>{name}</button>
            ))}
          </div>
        )}
        <h3>{spoken ? "Try saying" : "Try one of these"}</h3>
        <ul className="prompts">
          {SCENES.find((s) => s.id === scene)[spoken && lang === "hi-IN" ? "hindi" : "prompts"].map((p) => (
            <li key={p}>{spoken ? <q>{p}</q> : <button type="button" onClick={() => fill(p)}>{p}</button>}</li>
          ))}
        </ul>
        <p className="fine">
          The demo app’s text and field values are sent to an AI model so it can choose each step.{spoken && " Your recorded speech is sent to a speech service."} Use made-up details.
        </p>
      </div>
      <div className="card stage">
        <div className="card-head" data-agent-ignore="">
          <h2><i>02</i>Demo app</h2>
          <button type="button" className="meta reset" onClick={() => { stopRun(); setRound((r) => r + 1); }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" /></svg>
            Reset demo
          </button>
        </div>
        <DemoApp key={round} scene={scene} onScene={setScene} />
      </div>
    </div>
  );
}
