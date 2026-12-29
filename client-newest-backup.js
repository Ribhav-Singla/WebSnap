// src/useAgent.js
import { useRef, useState } from "react";

// src/core/snapshot.js
function snapshot() {
  if (!document.body) throw new Error("The page has no body");
  const visible = (e) => !e.closest('[aria-hidden="true"],[inert],[data-agent-ignore]') && e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const name = (e, seen = /* @__PURE__ */ new Set()) => {
    if (!e || seen.has(e)) return "";
    seen.add(e);
    const referenced = (e.getAttribute("aria-labelledby") || "").split(/\s+/).map((id) => name(document.getElementById(id), seen)).filter(Boolean).join(" ");
    return referenced || e.getAttribute("aria-label") || [...e.labels || []].map((l) => name(l, seen)).filter(Boolean).join(" ") || (["button", "submit", "reset"].includes(e.type) ? e.value : "") || e.getAttribute("alt") || (e.tagName === "INPUT" ? "" : [...e.childNodes].map(
      (n) => n.nodeType === 3 ? n.textContent : n.nodeType === 1 && n.getAttribute("aria-hidden") !== "true" ? name(n, seen) : ""
    ).join(" ").replace(/\s+/g, " ").trim()) || e.getAttribute("title") || e.getAttribute("placeholder") || "";
  };
  const roles = [
    "button",
    "link",
    "checkbox",
    "radio",
    "switch",
    "tab",
    "menuitem",
    "menuitemradio",
    "menuitemcheckbox",
    "option",
    "gridcell",
    "combobox",
    "textbox",
    "searchbox",
    "spinbutton",
    "slider"
  ];
  const selector = 'a[href],button,input,textarea,select,summary,[contenteditable="true"],' + roles.map((r) => `[role="${r}"]`).join(",");
  const pointer = (e) => !!e && getComputedStyle(e).cursor === "pointer";
  const clickable = (e) => e.hasAttribute("onclick") || e.hasAttribute("tabindex") && e.tabIndex >= 0 && !!e.innerText?.trim() || pointer(e) && !pointer(e.parentElement);
  const role = (e) => {
    const explicit = e.getAttribute("role");
    if (roles.includes(explicit)) return explicit;
    const tag = e.tagName;
    if (tag === "BUTTON" || tag === "SUMMARY") return "button";
    if (tag === "A") return "link";
    if (tag === "SELECT") return "combobox";
    if (tag === "TEXTAREA" || e.isContentEditable) return "textbox";
    if (tag === "INPUT") {
      if (["checkbox", "radio"].includes(e.type)) return e.type;
      if (["button", "submit", "reset", "image"].includes(e.type)) return "button";
      if (e.type === "search") return "searchbox";
      if (e.type === "number") return "spinbutton";
      if (e.type === "range") return "slider";
      return "textbox";
    }
    return "button";
  };
  const custom = [...document.body.querySelectorAll(
    "div,span,li,label,p,img,svg,td,h1,h2,h3,h4,h5,h6,[onclick],[tabindex]"
  )].filter((e) => !e.matches(selector) && !e.closest(selector) && !e.querySelector(selector) && visible(e) && clickable(e));
  const candidates = [...document.querySelectorAll(selector), ...custom].sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
  const fullScreenLayer = (hit) => {
    for (let n = hit; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      if (n.matches?.('dialog:modal,[aria-modal="true"]')) return n;
      const position = getComputedStyle(n).position;
      if (position !== "fixed" && position !== "absolute") continue;
      const r = n.getBoundingClientRect();
      if (r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.9 && r.top <= innerHeight * 0.05 && r.left <= innerWidth * 0.05) return n;
    }
    return null;
  };
  const onTop = (e) => {
    const r = e.getBoundingClientRect();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return null;
    const hit = document.elementFromPoint(x, y);
    return !!hit && (e.contains(hit) || hit.contains(e) || [...e.labels || []].some((l) => l.contains(hit)));
  };
  const votes = /* @__PURE__ */ new Map();
  const GRID = 6;
  for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) {
    const layer = fullScreenLayer(document.elementFromPoint((i + 0.5) / GRID * innerWidth, (j + 0.5) / GRID * innerHeight));
    if (layer) votes.set(layer, (votes.get(layer) || 0) + 1);
  }
  const shown = candidates.filter((e) => e.type !== "hidden" && visible(e));
  let popupRoots = [];
  for (const [layer, count] of [...votes].sort((a, b) => b[1] - a[1])) {
    const inside = shown.filter((e) => layer.contains(e));
    if (inside.length >= shown.length * 0.9) continue;
    if (inside.length && count >= GRID * GRID * 0.6) {
      popupRoots = [layer];
      break;
    }
    if (!inside.length && count >= GRID * GRID * 0.2) {
      const roots = /* @__PURE__ */ new Set();
      for (const e of shown) {
        if (onTop(e) !== true) continue;
        let n = e;
        while (n.parentElement && !n.parentElement.contains(layer)) n = n.parentElement;
        roots.add(n);
      }
      popupRoots = [...roots].filter((root) => shown.filter((e) => root.contains(e)).length < shown.length * 0.6);
      if (popupRoots.length) break;
    }
  }
  const popup = popupRoots.length > 0;
  const inPopup = (e) => popupRoots.some((root) => root.contains(e));
  const hiddenBehindPopup = popup ? shown.filter((e) => !inPopup(e)).length : 0;
  const elements = [];
  const nodes = [];
  for (const e of candidates) {
    if (popup && !inPopup(e)) continue;
    if (e.type === "hidden" || !visible(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    const item = {
      index: elements.length + 1,
      role: role(e),
      tag: e.tagName.toLowerCase(),
      label: name(e).slice(0, 300),
      // Page coordinates (independent of scroll) and whether it is on screen right now.
      rect: { x: Math.round(r.x + scrollX), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) },
      in_viewport: r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth
    };
    if (e.type === "password") item.value = e.value ? "[hidden]" : "";
    else if ("value" in e && e.tagName !== "BUTTON" && e.tagName !== "LI") item.value = String(e.value);
    if (e.placeholder) item.placeholder = e.placeholder;
    if (e.getAttribute("href")) item.href = e.href;
    if (["checkbox", "radio"].includes(e.type)) item.checked = e.checked;
    for (const key of ["checked", "selected", "expanded", "pressed"]) {
      const v = e.getAttribute("aria-" + key);
      if (v !== null) item[key] = v;
    }
    if (e.disabled || e.getAttribute("aria-disabled") === "true") item.disabled = true;
    if (e.readOnly) item.readonly = true;
    if (e.required) item.required = true;
    if (e.tagName === "SELECT") {
      item.options = [...e.options].map((o) => ({ value: o.value, label: o.label, selected: o.selected, disabled: o.disabled }));
    }
    if (onTop(e) === false) item.covered = true;
    elements.push(item);
    nodes.push(e);
  }
  const headings = [];
  const sections = [];
  for (const h of document.querySelectorAll("h1,h2,h3,h4,h5,h6,[role=heading]")) {
    if (popup && !inPopup(h) || !visible(h)) continue;
    const text2 = h.innerText.trim().replace(/\s+/g, " ");
    if (!text2) continue;
    headings.push({ index: headings.length + 1, level: Number(h.getAttribute("aria-level") || h.tagName[1]) || null, text: text2.slice(0, 200) });
    sections.push(h);
  }
  let text = popup ? popupRoots.map((root) => root.innerText).join("\n") : document.body.innerText;
  for (const own of document.querySelectorAll("[data-agent-ignore]")) text = text.replace(own.innerText, "");
  const state = {
    url: location.href,
    title: document.title,
    lang: document.documentElement.lang || null,
    viewport: { w: innerWidth, h: innerHeight },
    scroll: { x: scrollX, y: scrollY, height: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) },
    // When a popup is open, headings / elements / text below describe ONLY the popup.
    popup: popup ? { open: true, hidden_behind: hiddenBehindPopup } : { open: false },
    headings,
    elements,
    text
  };
  return { state, nodes, sections };
}

// src/core/perform.js
async function perform(action, nodes, sections = []) {
  const sleep2 = (ms) => new Promise((r) => setTimeout(r, ms));
  const operation = action.operation;
  if (operation === "SCROLL_DOWN" || operation === "SCROLL_UP") {
    const before = scrollY;
    scrollBy({ top: (operation === "SCROLL_DOWN" ? 0.8 : -0.8) * innerHeight, behavior: "instant" });
    await sleep2(100);
    return scrollY === before ? { ok: false, error: "The page did not scroll" } : { ok: true };
  }
  if (operation === "SCROLL_TO") {
    const heading = sections[action.target - 1];
    if (!heading || !heading.isConnected) return { ok: false, error: "The section is no longer on the page" };
    for (let d = heading.closest("details"); d; d = d.parentElement?.closest("details")) d.open = true;
    const margin = heading.style.scrollMarginTop;
    heading.style.scrollMarginTop = `${Math.min(120, innerHeight * 0.15)}px`;
    heading.scrollIntoView({ block: "start", behavior: "smooth" });
    await sleep2(500);
    heading.style.scrollMarginTop = margin;
    return { ok: true };
  }
  const node = nodes[action.target - 1];
  if (!node || !node.isConnected) return { ok: false, error: "The element is no longer on the page" };
  node.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
  await sleep2(60);
  if (operation === "CLICK") {
    const r = node.getBoundingClientRect();
    const at = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      button: 0,
      clientX: r.x + r.width / 2,
      clientY: r.y + r.height / 2
    };
    node.dispatchEvent(new PointerEvent("pointerdown", { ...at, buttons: 1, pointerType: "mouse", isPrimary: true }));
    node.dispatchEvent(new MouseEvent("mousedown", { ...at, buttons: 1 }));
    if (typeof node.focus === "function") node.focus({ preventScroll: true });
    node.dispatchEvent(new PointerEvent("pointerup", { ...at, pointerType: "mouse", isPrimary: true }));
    node.dispatchEvent(new MouseEvent("mouseup", at));
    if (typeof node.click === "function") node.click();
    else node.dispatchEvent(new MouseEvent("click", at));
    return { ok: true };
  }
  if (operation === "TYPE_TEXT") {
    node.focus({ preventScroll: true });
    if (node.isContentEditable) {
      document.execCommand("selectAll");
      document.execCommand("insertText", false, action.text);
    } else if ("value" in node) {
      node.value = action.text;
      node.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: action.text }));
      node.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      return { ok: false, error: "The element is not a text field" };
    }
    return { ok: true };
  }
  if (operation === "PRESS_ENTER") {
    node.focus({ preventScroll: true });
    const key = { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true, composed: true };
    const proceed = node.dispatchEvent(new KeyboardEvent("keydown", key));
    node.dispatchEvent(new KeyboardEvent("keypress", key));
    node.dispatchEvent(new KeyboardEvent("keyup", key));
    if (proceed && node.form && node.tagName !== "TEXTAREA") node.form.requestSubmit();
    return { ok: true };
  }
  if (operation === "SELECT") {
    if (node.tagName !== "SELECT") return { ok: false, error: "The element is not a dropdown" };
    const option = node.options[action.option.number - 1];
    if (!option || option.value !== action.option.value) return { ok: false, error: "The dropdown options changed" };
    node.selectedIndex = option.index;
    node.dispatchEvent(new Event("input", { bubbles: true }));
    node.dispatchEvent(new Event("change", { bubbles: true }));
    return { ok: true };
  }
  return { ok: false, error: "Unknown operation " + operation };
}

// src/core/runAgent.js
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function runAgent({ goal, serverUrl, apiKey, maxSteps = 25, signal, onStep, fetch: request = globalThis.fetch }) {
  const history = [];
  for (let n = 1; n <= maxSteps; n++) {
    if (signal?.aborted) return "stopped";
    const { state, nodes, sections } = snapshot();
    const response = await request(`${serverUrl.replace(/\/$/, "")}/act`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...apiKey ? { Authorization: `Bearer ${apiKey}` } : {} },
      body: JSON.stringify({ state, goal, history }),
      signal
    });
    const action = await response.json();
    if (!response.ok) throw new Error(action.error || `Agent server returned ${response.status}`);
    const step = { n, operation: action.operation, reason: action.reason };
    if (action.element) step.target = `[${action.target}] ${action.element.label}`.slice(0, 90);
    if (action.text) step.text = action.text;
    if (action.option) step.text = action.option.label;
    if (action.operation === "DONE" || action.operation === "BLOCKED") {
      onStep?.(step);
      return action.operation.toLowerCase();
    }
    if (action.operation === "WAIT") {
      await sleep(1500);
      step.result = "ok";
    } else {
      const result = await perform(action, nodes, sections);
      step.result = result.ok ? "ok" : result.error;
      await sleep(1e3);
    }
    onStep?.(step);
    history.push({
      // key: the server's id for this action, so it never picks the same action twice in one run.
      key: action.key,
      operation: step.operation,
      target: step.target,
      text: step.text,
      result: step.result,
      page_url_changed: location.href !== state.url
    });
  }
  return `stopped after ${maxSteps} steps`;
}

// src/useAgent.js
function useAgent({ serverUrl, apiKey, maxSteps, fetch }) {
  const [status, setStatus] = useState("idle");
  const [steps, setSteps] = useState([]);
  const [error, setError] = useState("");
  const controller = useRef(null);
  const running = status === "running";
  async function run(goal) {
    if (running || !goal.trim()) return;
    controller.current = new AbortController();
    setSteps([]);
    setError("");
    setStatus("running");
    try {
      const final = await runAgent({
        goal,
        serverUrl,
        apiKey,
        maxSteps,
        fetch,
        signal: controller.current.signal,
        onStep: (step) => setSteps((s) => [...s, step])
      });
      setStatus(final);
    } catch (e) {
      if (controller.current.signal.aborted) return setStatus("stopped");
      setError(e.message);
      setStatus("error");
    }
  }
  const stop = () => controller.current?.abort();
  return { status, steps, error, running, run, stop };
}

// src/styles.js
var colors = {
  text: "#1f2937",
  muted: "#6b7280",
  faint: "#9ca3af",
  border: "#e5e7eb",
  surface: "#fff",
  panel: "#f9fafb",
  primary: "#2563eb",
  success: "#16a34a",
  warning: "#d97706",
  danger: "#dc2626"
};
var statusColors = { running: colors.primary, done: colors.success, blocked: colors.warning, error: colors.danger };
var css = {
  root: { fontFamily: "system-ui, -apple-system, sans-serif", fontSize: 14, color: colors.text },
  form: { display: "flex", gap: 8, padding: 6, background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: 12, boxShadow: "0 1px 3px rgba(0,0,0,.08)" },
  input: { flex: 1, minWidth: 0, padding: "8px 10px", border: "none", outline: "none", background: "transparent", font: "inherit", color: "inherit" },
  button: { padding: "8px 16px", border: "none", borderRadius: 8, font: "inherit", fontWeight: 600, color: "#fff", cursor: "pointer" },
  panel: { marginTop: 8, padding: "10px 12px", background: colors.panel, border: `1px solid ${colors.border}`, borderRadius: 12 },
  status: { display: "inline-block", padding: "2px 8px", borderRadius: 999, fontSize: 12, fontWeight: 600, color: "#fff", textTransform: "capitalize" },
  list: { listStyle: "none", margin: "8px 0 0", padding: 0, display: "grid", gap: 6, maxHeight: 240, overflowY: "auto" },
  step: { display: "flex", gap: 8, alignItems: "baseline" },
  num: { flex: "none", width: 20, color: colors.faint, fontSize: 12, textAlign: "right" },
  op: { fontWeight: 600, fontSize: 12, fontFamily: "ui-monospace, monospace" },
  reason: { color: colors.muted, fontSize: 13 },
  error: { color: colors.danger }
};

// src/components/GoalInput.jsx
import { useState as useState2 } from "react";
import { jsx, jsxs } from "react/jsx-runtime";
function GoalInput({ running, onRun, onStop, placeholder }) {
  const [goal, setGoal] = useState2("");
  const empty = !goal.trim();
  return /* @__PURE__ */ jsxs("form", { onSubmit: (e) => {
    e.preventDefault();
    onRun(goal);
  }, style: css.form, children: [
    /* @__PURE__ */ jsx(
      "input",
      {
        value: goal,
        onChange: (e) => setGoal(e.target.value),
        placeholder,
        disabled: running,
        style: css.input
      }
    ),
    running ? /* @__PURE__ */ jsx("button", { type: "button", onClick: onStop, style: { ...css.button, background: colors.danger }, children: "Stop" }) : /* @__PURE__ */ jsx("button", { type: "submit", disabled: empty, style: { ...css.button, background: colors.primary, opacity: empty ? 0.5 : 1 }, children: "Run" })
  ] });
}

// src/components/StatusBadge.jsx
import { jsx as jsx2 } from "react/jsx-runtime";
function StatusBadge({ status }) {
  return /* @__PURE__ */ jsx2("span", { style: { ...css.status, background: statusColors[status] || colors.muted }, children: status });
}

// src/components/StepList.jsx
import { jsx as jsx3, jsxs as jsxs2 } from "react/jsx-runtime";
function StepList({ steps }) {
  return /* @__PURE__ */ jsx3("ol", { style: css.list, children: steps.map((s) => /* @__PURE__ */ jsxs2("li", { style: css.step, children: [
    /* @__PURE__ */ jsx3("span", { style: css.num, children: s.n }),
    /* @__PURE__ */ jsxs2("div", { children: [
      /* @__PURE__ */ jsx3("span", { style: css.op, children: s.operation }),
      " ",
      s.target,
      " ",
      s.text && `"${s.text}"`,
      s.result && s.result !== "ok" && /* @__PURE__ */ jsxs2("span", { style: css.error, children: [
        " (",
        s.result,
        ")"
      ] }),
      /* @__PURE__ */ jsx3("div", { style: css.reason, children: s.reason })
    ] })
  ] }, s.n)) });
}

// src/components/AgentBar.jsx
import { jsx as jsx4, jsxs as jsxs3 } from "react/jsx-runtime";
function AgentBar({ serverUrl, apiKey, maxSteps, fetch, placeholder = "What should I do on this page?", className, style }) {
  const { status, steps, error, running, run, stop } = useAgent({ serverUrl, apiKey, maxSteps, fetch });
  return /* @__PURE__ */ jsxs3("div", { "data-agent-ignore": "", className, style: { ...css.root, ...style }, children: [
    /* @__PURE__ */ jsx4(GoalInput, { running, onRun: run, onStop: stop, placeholder }),
    status !== "idle" && /* @__PURE__ */ jsxs3("div", { style: css.panel, children: [
      /* @__PURE__ */ jsx4(StatusBadge, { status }),
      error && /* @__PURE__ */ jsxs3("span", { style: css.error, children: [
        " ",
        error
      ] }),
      /* @__PURE__ */ jsx4(StepList, { steps })
    ] })
  ] });
}

// src/variants/MicAgent.jsx
import { useEffect as useEffect2, useRef as useRef3, useState as useState3 } from "react";

// src/variants/useClearAfterRun.js
import { useEffect, useRef as useRef2 } from "react";
function useClearAfterRun(status, clear, delay = 3e3) {
  const wasRunning = useRef2(false);
  useEffect(() => {
    if (status === "running") {
      wasRunning.current = true;
      return;
    }
    if (!wasRunning.current || status === "idle") return;
    wasRunning.current = false;
    const t = setTimeout(clear, delay);
    return () => clearTimeout(t);
  }, [status]);
}

// src/variants/MicAgent.jsx
import { jsx as jsx5, jsxs as jsxs4 } from "react/jsx-runtime";
var KEYFRAMES = `@keyframes rivkit-pulse{0%{box-shadow:0 0 0 0 rgba(220,38,38,.5)}100%{box-shadow:0 0 0 18px rgba(220,38,38,0)}}
@keyframes rivkit-float{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`;
var Recognition = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
function MicAgent({ serverUrl, apiKey, maxSteps, fetch, lang = "en-US", className, style }) {
  const { status, error, running, run, stop } = useAgent({ serverUrl, apiKey, maxSteps, fetch });
  const [listening, setListening] = useState3(false);
  const [text, setText] = useState3("");
  const recognition = useRef3(null);
  useClearAfterRun(status, () => setText(""));
  useEffect2(() => () => recognition.current?.abort(), []);
  function listen() {
    if (!Recognition) return setText("Voice input is not supported in this browser.");
    const r = new Recognition();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false;
    let heard = "";
    r.onresult = (e) => {
      heard = Array.from(e.results, (res) => res[0].transcript).join("");
      setText(heard);
    };
    r.onerror = (e) => {
      if (e.error !== "no-speech" && e.error !== "aborted") setText(`Mic error: ${e.error}`);
    };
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
    if (listening) return recognition.current?.stop();
    listen();
  }
  const shown = text || (running ? "Working\u2026" : "");
  const bg = listening ? colors.danger : running ? colors.primary : colors.text;
  return /* @__PURE__ */ jsxs4(
    "div",
    {
      "data-agent-ignore": "",
      className,
      style: { position: "fixed", right: 24, bottom: 24, zIndex: 2147483e3, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 10, fontFamily: "system-ui, -apple-system, sans-serif", fontSize: 14, ...style },
      children: [
        /* @__PURE__ */ jsx5("style", { children: KEYFRAMES }),
        shown && /* @__PURE__ */ jsxs4("div", { style: { maxWidth: 320, padding: "8px 12px", borderRadius: 12, background: "rgba(17,24,39,.9)", color: "#fff", boxShadow: "0 4px 14px rgba(0,0,0,.2)", animation: "rivkit-float .2s ease-out" }, children: [
          shown,
          status !== "idle" && status !== "running" && /* @__PURE__ */ jsxs4("div", { style: { marginTop: 4, fontSize: 12, color: statusColors[status] ? "#fff" : colors.faint, opacity: 0.8, textTransform: "capitalize" }, children: [
            status,
            error && `: ${error}`
          ] })
        ] }),
        /* @__PURE__ */ jsx5(
          "button",
          {
            type: "button",
            onClick,
            "aria-label": running ? "Stop" : listening ? "Stop listening" : "Speak a command",
            style: { width: 56, height: 56, borderRadius: "50%", border: "none", cursor: "pointer", background: bg, color: "#fff", display: "grid", placeItems: "center", boxShadow: "0 4px 14px rgba(0,0,0,.25)", animation: listening ? "rivkit-pulse 1s ease-out infinite" : "none" },
            children: running ? /* @__PURE__ */ jsx5("svg", { width: "18", height: "18", viewBox: "0 0 24 24", fill: "currentColor", children: /* @__PURE__ */ jsx5("rect", { x: "5", y: "5", width: "14", height: "14", rx: "2" }) }) : /* @__PURE__ */ jsxs4("svg", { width: "22", height: "22", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", children: [
              /* @__PURE__ */ jsx5("rect", { x: "9", y: "3", width: "6", height: "11", rx: "3" }),
              /* @__PURE__ */ jsx5("path", { d: "M5 11a7 7 0 0 0 14 0M12 18v3" })
            ] })
          }
        )
      ]
    }
  );
}

// src/variants/SearchAgent.jsx
import { useState as useState4 } from "react";
import { jsx as jsx6, jsxs as jsxs5 } from "react/jsx-runtime";
function SearchAgent({ serverUrl, apiKey, maxSteps, fetch, placeholder = "Ask the agent to do something\u2026", className, style }) {
  const { status, error, running, run, stop } = useAgent({ serverUrl, apiKey, maxSteps, fetch });
  const [text, setText] = useState4("");
  useClearAfterRun(status, () => setText(""));
  const ended = status !== "idle" && status !== "running" && text;
  return /* @__PURE__ */ jsxs5("div", { "data-agent-ignore": "", className, style: { fontFamily: "system-ui, -apple-system, sans-serif", fontSize: 14, color: colors.text, ...style }, children: [
    /* @__PURE__ */ jsxs5(
      "form",
      {
        onSubmit: (e) => {
          e.preventDefault();
          run(text);
        },
        style: { display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", background: colors.surface, border: `1px solid ${running ? colors.primary : colors.border}`, borderRadius: 6, boxShadow: "0 1px 3px rgba(0,0,0,.08)" },
        children: [
          /* @__PURE__ */ jsxs5("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: colors.muted, strokeWidth: "2", strokeLinecap: "round", children: [
            /* @__PURE__ */ jsx6("circle", { cx: "11", cy: "11", r: "7" }),
            /* @__PURE__ */ jsx6("path", { d: "m20 20-4-4" })
          ] }),
          /* @__PURE__ */ jsx6(
            "input",
            {
              value: text,
              onChange: (e) => setText(e.target.value),
              readOnly: running,
              placeholder,
              onKeyDown: (e) => {
                if (e.key === "Escape" && running) stop();
              },
              style: { flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", font: "inherit", color: "inherit" }
            }
          ),
          running && /* @__PURE__ */ jsx6(
            "button",
            {
              type: "button",
              onClick: stop,
              "aria-label": "Stop",
              style: { border: "none", background: "none", cursor: "pointer", color: colors.muted, fontSize: 16, lineHeight: 1 },
              children: "\xD7"
            }
          )
        ]
      }
    ),
    (running || ended) && /* @__PURE__ */ jsxs5("div", { style: { marginTop: 6, fontSize: 12, color: running ? colors.primary : statusColors[status] || colors.muted, textTransform: "capitalize" }, children: [
      running ? "Working\u2026" : status,
      error && !running && `: ${error}`
    ] })
  ] });
}

// src/variants/DynamicIsland.jsx
import { useEffect as useEffect3, useRef as useRef4, useState as useState5 } from "react";
import { Fragment, jsx as jsx7, jsxs as jsxs6 } from "react/jsx-runtime";
var Recognition2 = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
var STOP_WORDS = /^(stop|cancel|never ?mind|abort)\b/i;
var KEYFRAMES2 = `
@keyframes rivkit-island-bar{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
@keyframes rivkit-island-dot{0%{box-shadow:0 0 0 0 rgba(52,211,153,.7)}100%{box-shadow:0 0 0 7px rgba(52,211,153,0)}}
@keyframes rivkit-island-spin{to{transform:rotate(360deg)}}
@keyframes rivkit-island-in{from{opacity:0;filter:blur(4px);transform:scale(.96)}to{opacity:1;filter:none;transform:none}}`;
var SIZES = {
  off: { width: 150, height: 36, radius: 18 },
  idle: { width: 124, height: 36, radius: 18 },
  hearing: { width: 360, height: 58, radius: 29 },
  running: { width: 380, height: 84, radius: 32 },
  result: { width: 340, height: 58, radius: 29 }
};
var SPRING = "cubic-bezier(.32,1.35,.45,1)";
var normalize = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
function describeStep(step) {
  if (!step) return "Reading the page\u2026";
  const target = (step.target || "").replace(/^\[\d+\]\s*/, "");
  switch (step.operation) {
    case "CLICK":
      return `Clicked ${target}`;
    case "TYPE_TEXT":
      return `Typed "${step.text}"${target ? ` in ${target}` : ""}`;
    case "SELECT":
      return `Chose ${step.text}${target ? ` in ${target}` : ""}`;
    case "SCROLL_TO":
      return `Went to ${target}`;
    case "PRESS_ENTER":
      return `Pressed Enter${target ? ` in ${target}` : ""}`;
    case "SCROLL_DOWN":
      return "Scrolled down";
    case "SCROLL_UP":
      return "Scrolled up";
    case "WAIT":
      return "Waiting for the page\u2026";
    default:
      return step.reason || step.operation;
  }
}
var RESULT = {
  done: { icon: "\u2713", color: "#34d399", text: "Done" },
  blocked: { icon: "!", color: "#fbbf24", text: "Couldn't do that here" },
  stopped: { icon: "\u25A0", color: "#9ca3af", text: "Stopped" },
  error: { icon: "\xD7", color: "#f87171", text: "Something went wrong" }
};
function DynamicIsland({ serverUrl, apiKey, maxSteps, fetch, lang = "en-US", wakeWord, autoStart = true, top = 12, className, style }) {
  const { status, steps, error, running, run, stop } = useAgent({ serverUrl, apiKey, maxSteps, fetch });
  const [listening, setListening] = useState5(false);
  const [heard, setHeard] = useState5("");
  const [goal, setGoal] = useState5("");
  const [note, setNote] = useState5("");
  const recognition = useRef4(null);
  const wanted = useRef4(false);
  const onFinal = useRef4(() => {
  });
  useClearAfterRun(status, () => setGoal(""));
  onFinal.current = (sentence) => {
    setHeard("");
    if (running) {
      if (STOP_WORDS.test(normalize(sentence))) stop();
      return;
    }
    let command = sentence.trim();
    if (wakeWord) {
      const wake = normalize(wakeWord), said = normalize(command);
      if (!said.startsWith(wake)) return;
      command = said.slice(wake.length).trim();
    }
    if (!command || STOP_WORDS.test(normalize(command))) return;
    setNote("");
    setGoal(command);
    run(command);
  };
  function startListening() {
    if (!Recognition2) {
      setNote("Voice isn't supported in this browser");
      return;
    }
    wanted.current = true;
    const r = new Recognition2();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let interim = "", final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const text = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += text;
        else interim += text;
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
      const delay = Date.now() - startedAt < 1500 ? 3e3 : 250;
      if (wanted.current) setTimeout(() => {
        if (wanted.current && recognition.current === r) startListening();
      }, delay);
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
  useEffect3(() => {
    if (autoStart) startListening();
    return () => {
      wanted.current = false;
      recognition.current?.abort();
    };
  }, []);
  function onClick() {
    if (running) return stop();
    if (listening || wanted.current) return stopListening();
    startListening();
  }
  const finished = !running && goal && status !== "idle" && status !== "running";
  const mode = running ? "running" : heard ? "hearing" : finished ? "result" : listening ? "idle" : "off";
  const size = SIZES[mode];
  const result = RESULT[status] || { icon: "\u25A0", color: "#9ca3af", text: status };
  const lastStep = steps[steps.length - 1];
  const label = running ? "Stop the command" : listening ? "Listening. Tap to turn the microphone off" : "Tap to start listening";
  return /* @__PURE__ */ jsxs6(
    "div",
    {
      "data-agent-ignore": "",
      className,
      style: { position: "fixed", top, left: "50%", transform: "translateX(-50%)", zIndex: 2147483e3, fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif", ...style },
      children: [
        /* @__PURE__ */ jsx7("style", { children: KEYFRAMES2 }),
        /* @__PURE__ */ jsx7(
          "button",
          {
            type: "button",
            onClick,
            "aria-label": label,
            title: note || label,
            style: {
              width: size.width,
              height: size.height,
              borderRadius: size.radius,
              maxWidth: "calc(100vw - 24px)",
              display: "block",
              padding: 0,
              border: "none",
              cursor: "pointer",
              overflow: "hidden",
              textAlign: "left",
              background: "#000",
              color: "#fff",
              boxShadow: "0 8px 30px rgba(0,0,0,.28), inset 0 0 0 1px rgba(255,255,255,.06)",
              transition: `width .5s ${SPRING}, height .5s ${SPRING}, border-radius .5s ${SPRING}`
            },
            children: /* @__PURE__ */ jsxs6(
              "div",
              {
                role: "status",
                "aria-live": "polite",
                style: { height: "100%", display: "flex", alignItems: "center", gap: 10, padding: mode === "running" ? "0 14px 0 18px" : "0 16px", animation: "rivkit-island-in .35s ease-out" },
                children: [
                  mode === "off" && /* @__PURE__ */ jsxs6(Fragment, { children: [
                    /* @__PURE__ */ jsx7(MicIcon, { off: true }),
                    /* @__PURE__ */ jsx7("span", { style: { fontSize: 13, color: "#d1d5db", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }, children: note || "Tap to listen" })
                  ] }),
                  mode === "idle" && /* @__PURE__ */ jsxs6(Fragment, { children: [
                    /* @__PURE__ */ jsx7("span", { style: { width: 7, height: 7, borderRadius: "50%", background: "#34d399", animation: "rivkit-island-dot 1.6s ease-out infinite", flex: "none" } }),
                    /* @__PURE__ */ jsx7("span", { style: { flex: 1 } }),
                    /* @__PURE__ */ jsx7(Wave, {})
                  ] }),
                  mode === "hearing" && /* @__PURE__ */ jsxs6(Fragment, { children: [
                    /* @__PURE__ */ jsx7(Wave, { active: true }),
                    /* @__PURE__ */ jsx7("span", { style: { flex: 1, fontSize: 15, lineHeight: 1.3, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }, children: heard })
                  ] }),
                  mode === "running" && /* @__PURE__ */ jsxs6(Fragment, { children: [
                    /* @__PURE__ */ jsx7("span", { style: { width: 22, height: 22, flex: "none", borderRadius: "50%", border: "2.5px solid rgba(255,255,255,.18)", borderTopColor: "#60a5fa", animation: "rivkit-island-spin .8s linear infinite" } }),
                    /* @__PURE__ */ jsxs6("span", { style: { flex: 1, minWidth: 0 }, children: [
                      /* @__PURE__ */ jsx7("span", { style: { display: "block", fontSize: 15, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }, children: goal }),
                      /* @__PURE__ */ jsxs6("span", { style: { display: "block", marginTop: 3, fontSize: 13, color: "#9ca3af", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }, children: [
                        steps.length ? `${steps.length}. ` : "",
                        describeStep(lastStep)
                      ] })
                    ] }),
                    /* @__PURE__ */ jsx7("span", { "aria-hidden": "true", style: { width: 30, height: 30, flex: "none", borderRadius: "50%", background: "rgba(255,255,255,.14)", display: "grid", placeItems: "center" }, children: /* @__PURE__ */ jsx7("svg", { width: "11", height: "11", viewBox: "0 0 12 12", children: /* @__PURE__ */ jsx7("rect", { width: "12", height: "12", rx: "2.5", fill: "#fff" }) }) })
                  ] }),
                  mode === "result" && /* @__PURE__ */ jsxs6(Fragment, { children: [
                    /* @__PURE__ */ jsx7("span", { style: { width: 24, height: 24, flex: "none", borderRadius: "50%", background: result.color, color: "#000", display: "grid", placeItems: "center", fontSize: 13, fontWeight: 800 }, children: result.icon }),
                    /* @__PURE__ */ jsxs6("span", { style: { flex: 1, minWidth: 0 }, children: [
                      /* @__PURE__ */ jsx7("span", { style: { display: "block", fontSize: 14, fontWeight: 600, color: result.color }, children: result.text }),
                      /* @__PURE__ */ jsx7("span", { style: { display: "block", fontSize: 12, color: "#9ca3af", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }, children: status === "error" ? error : goal })
                    ] })
                  ] })
                ]
              },
              mode
            )
          }
        )
      ]
    }
  );
}
function Wave({ active = false }) {
  return /* @__PURE__ */ jsx7("span", { "aria-hidden": "true", style: { display: "flex", alignItems: "center", gap: 2.5, height: 16, flex: "none" }, children: [0, 1, 2, 3, 4].map((i) => /* @__PURE__ */ jsx7("span", { style: {
    width: 3,
    height: active ? 16 : 10,
    borderRadius: 2,
    background: active ? "#34d399" : "rgba(255,255,255,.55)",
    transformOrigin: "center",
    animation: `rivkit-island-bar ${active ? 0.6 : 1.4}s ease-in-out ${i * 0.12}s infinite`
  } }, i)) });
}
function MicIcon({ off }) {
  return /* @__PURE__ */ jsxs6("svg", { width: "15", height: "15", viewBox: "0 0 24 24", fill: "none", stroke: off ? "#9ca3af" : "#fff", strokeWidth: "2", strokeLinecap: "round", style: { flex: "none" }, children: [
    /* @__PURE__ */ jsx7("rect", { x: "9", y: "3", width: "6", height: "11", rx: "3" }),
    /* @__PURE__ */ jsx7("path", { d: "M5 11a7 7 0 0 0 14 0M12 18v3" }),
    off && /* @__PURE__ */ jsx7("path", { d: "M3 3l18 18" })
  ] });
}
export {
  AgentBar,
  DynamicIsland,
  MicAgent,
  SearchAgent,
  runAgent,
  useAgent
};
