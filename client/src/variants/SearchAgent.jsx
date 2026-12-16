import { useState } from "react";
import { useAgent } from "../useAgent.js";
import { colors, statusColors } from "../styles.js";
import { useClearAfterRun } from "./useClearAfterRun.js";

// <SearchAgent serverUrl="..." apiKey="pk_..." />
// A rectangular search bar. Type a goal and press Enter to send it. The text stays while the agent works
// and disappears 3 s after the run ends. Press Esc (or the x) during a run to stop it.
export function SearchAgent({ serverUrl, apiKey, maxSteps, fetch, placeholder = "Ask the agent to do something…", className, style }) {
  const { status, error, running, run, stop } = useAgent({ serverUrl, apiKey, maxSteps, fetch });
  const [text, setText] = useState("");

  useClearAfterRun(status, () => setText(""));

  const ended = status !== "idle" && status !== "running" && text;

  return (
    <div data-agent-ignore="" className={className} style={{ fontFamily: "system-ui, -apple-system, sans-serif", fontSize: 14, color: colors.text, ...style }}>
      <form onSubmit={(e) => { e.preventDefault(); run(text); }}
        style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", background: colors.surface, border: `1px solid ${running ? colors.primary : colors.border}`, borderRadius: 6, boxShadow: "0 1px 3px rgba(0,0,0,.08)" }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
        <input value={text} onChange={(e) => setText(e.target.value)} readOnly={running} placeholder={placeholder}
          onKeyDown={(e) => { if (e.key === "Escape" && running) stop(); }}
          style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", font: "inherit", color: "inherit" }} />
        {running && (
          <button type="button" onClick={stop} aria-label="Stop"
            style={{ border: "none", background: "none", cursor: "pointer", color: colors.muted, fontSize: 16, lineHeight: 1 }}>×</button>
        )}
      </form>
      {(running || ended) && (
        <div style={{ marginTop: 6, fontSize: 12, color: running ? colors.primary : statusColors[status] || colors.muted, textTransform: "capitalize" }}>
          {running ? "Working…" : status}{error && !running && `: ${error}`}
        </div>
      )}
    </div>
  );
}
