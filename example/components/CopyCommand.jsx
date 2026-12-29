"use client";

import { useState } from "react";

export function CopyCommand({ command }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard blocked: the command can still be selected by hand */ }
  }
  return (
    <span className="command">
      <code>{command}</code>
      <button type="button" onClick={copy} aria-label={`Copy ${command}`}>{copied ? "Copied" : "Copy"}</button>
    </span>
  );
}
