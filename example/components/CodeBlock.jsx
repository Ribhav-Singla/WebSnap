"use client";

import { useState } from "react";

// Just enough highlighting for the short JSX samples on this site.
const TOKENS = /(\/\/.*$)|("[^"]*")|(<\/?[A-Za-z]+|\/>)|\b(import|from|export|function|const|return)\b/g;

function highlight(line) {
  const out = [];
  let last = 0;
  for (const m of line.matchAll(TOKENS)) {
    out.push(line.slice(last, m.index));
    out.push(<span key={m.index} className={m[1] ? "c" : m[2] ? "s" : m[3] ? "t" : "k"}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  return [...out, line.slice(last)];
}

export function CodeBlock({ code, label }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard blocked: the code can still be selected by hand */ }
  }
  return (
    <div className="code">
      <button type="button" onClick={copy} aria-label={`Copy ${label}`}>{copied ? "Copied" : "Copy"}</button>
      <pre tabIndex={0} aria-label={label}><code>{code.split("\n").map((line, i) => <span key={i} className="line">{highlight(line)}{"\n"}</span>)}</code></pre>
    </div>
  );
}
