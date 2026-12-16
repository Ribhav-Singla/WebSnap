// Picks the next action for a page state, using only System One scores.
// System One never writes text: it answers yes/no questions with a 0..1 score. Each step:
//   1. list what could be done on the page (click this, fill that field with a value from the goal, ...),
//   2. ask System One about every candidate at once (the candidates are listed in the state it reads),
//   3. take the best-scoring candidate, or DONE / SCROLL_DOWN / BLOCKED.
// Text typed into fields is always copied from the user's goal, never generated.
import { scoreQuestions } from "./systemone.js";

const TEXT_ROLES = new Set(["textbox", "searchbox", "spinbutton"]);
const TOGGLE_ROLES = new Set(["checkbox", "radio", "switch"]);
const ROLE_NAMES = { textbox: "text field", searchbox: "search box", spinbutton: "number field", combobox: "dropdown", menuitem: "menu item", gridcell: "cell" };
const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const EMAIL_FIELD = /e-?mail/i;
const SEARCH_FIELD = /search|find|query/i;
const LEADING_FILLER = /^(?:as|the|a|an|to|for|with|is|me|my|named|called|of|in|on|at|search(?:\s+for)?|find|look\s+up|show|open|go\s+to)\s+/i;

// Thresholds on System One's 0..1 scores.
const FILL_MIN = 0.6; // "the goal gives this value for this field" / "asks to tick this box"
const DONE_MIN = 0.6; // "the goal is already carried out"
const NAV_MIN = 0.5; // a click: "is this the single best next action"
const NAV_WEAK = 0.3; // used when nothing else fits, before giving up

// Caps. System One takes ~20-25 ms per question and parallel requests barely help, so the number of
// questions is the step time: these keep a step to ~100 questions (~2-3 s) even on a large page.
const MAX_FIELDS = 6, MAX_VALUES = 6, MAX_OPTIONS = 25, MAX_NAVS = 40, MAX_TEXT = 400;
const SEARCH_INTENT = /\b(search|find|look\s*(up|for)|query)\b/i;
const STOP = new Set(["the", "and", "for", "with", "this", "that", "from", "into", "page", "please", "open", "show", "go", "take", "me", "my", "section", "click", "find", "want", "can", "you"]);
// Loose word stems ("pricing" and "price" both give "pric"), to rank candidates by words shared with the goal.
const stems = (text) => new Set(String(text || "").toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)?.filter((w) => !STOP.has(w)).map((w) => w.slice(0, 4)) || []);
const overlap = (a, b) => { let n = 0; for (const w of a) if (b.has(w)) n++; return n; };

export class ActError extends Error {}

const clip = (s, n = 80) => {
  s = String(s ?? "").replace(/\s+/g, " ").trim();
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
};
const describe = (e) => `the ${ROLE_NAMES[e.role] || e.role} "${clip(e.label || e.placeholder || e.href || "unlabelled")}"`;
const isChecked = (e) => e.checked === true || e.checked === "true";

// Values the goal itself gives, which may be typed into fields: quoted text, emails, phone numbers,
// numbers, the words after "search for" / "named" / "as" ..., and each comma- or "and"-separated part.
export function goalValues(goal) {
  const out = [];
  const add = (v) => {
    v = String(v || "").replace(/^[\s"'“”‘’]+|[\s"'“”‘’.,;:!?]+$/g, "");
    while (LEADING_FILLER.test(v)) v = v.replace(LEADING_FILLER, "");
    if (v && v.length <= 80 && !out.includes(v)) out.push(v);
  };
  const all = (re, group = 0) => { for (const m of goal.matchAll(re)) add(m[group] ?? m[0]); };

  all(/["“]([^"”]+)["”]/g, 1);
  all(/(?:^|\s)[‘']([^’']+)[’'](?=\s|$|[.,;:!?])/g, 1);
  all(/[^\s,;"'<>()]+@[^\s,;"'<>()]+\.[a-z]{2,}/gi);
  all(/https?:\/\/[^\s,;"'<>]+/gi);
  all(/\+?\d[\d\s().-]{6,}\d/g);
  all(/\b(?:search(?:\s+for)?|look\s+up|find|type|enter|write|named|called|with|as|is)\s+(.+?)(?=\s*(?:[,;.!?]|\band\b|\bthen\b|$))/gi, 1);
  all(/\b\d+(?:[.,:/-]\d+)*\b/g);
  for (const part of goal.split(/[,;]|\band\b|\bthen\b/i)) {
    const words = part.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    if (words.length <= 6) add(words.join(" "));
    if (words.length > 1) add(words.slice(-2).join(" "));
    add(words[words.length - 1]);
  }
  return out.slice(0, MAX_VALUES);
}

function summarize(step) {
  const parts = [step.operation, step.target, step.text && `"${step.text}"`].filter(Boolean).join(" ");
  return step.result && step.result !== "ok" ? `${parts} (failed: ${step.result})` : parts;
}

// The state System One reads with every question: the goal, the page, what was already done,
// and every possible click, so "is this the best one" is judged against the others.
function describeState({ state, goal, history, navs }) {
  const lines = [`User request: ${goal.trim()}`, `Page: ${clip(state.title, 150) || "(untitled)"} (${clip(state.url, 200)})`];
  if (state.popup?.open) lines.push("A popup is open; only its contents are listed.");
  const done = history.slice(-12).map((s, i) => `${i + 1}. ${summarize(s)}`);
  lines.push(done.length ? `Steps already done:\n${done.join("\n")}` : "Steps already done: none");
  if (navs.length) lines.push(`Possible actions:\n${navs.map((c) => `${c.id}. ${c.label}`).join("\n")}`);
  const text = clip(state.text, MAX_TEXT);
  if (text) lines.push(`Page text (start): ${text}`);
  return lines.join("\n");
}

// Every action that could be taken. "fill" candidates set a value the goal names; "nav" candidates
// are clicks and section jumps. Each carries the question(s) that score it.
function candidates(state, goal, history) {
  const list = [];
  const elements = (state.elements || []).filter((e) => !e.disabled);
  // On-screen elements first, so the caps drop the far-away ones.
  const ordered = [...elements].sort((a, b) => (b.in_viewport ? 1 : 0) - (a.in_viewport ? 1 : 0));
  const keys = history.map((h) => h?.key || "");
  const touched = (prefix) => keys.some((k) => k.startsWith(prefix));

  const goalStems = stems(goal);
  const searchWanted = SEARCH_INTENT.test(goal);
  const fields = ordered.filter((e) => !e.readonly && (TEXT_ROLES.has(e.role) || (e.role === "combobox" && e.tag !== "select")))
    .map((e, i) => ({ e, rank: overlap(stems(`${e.label} ${e.placeholder || ""}`), goalStems) * 100 - i }))
    .sort((a, b) => b.rank - a.rank).slice(0, MAX_FIELDS).map((x) => x.e);
  const placed = new Set(fields.map((e) => String(e.value ?? "")).filter(Boolean));
  const values = goalValues(goal).filter((v) => !placed.has(v)); // already in some field
  const mailFields = fields.filter((e) => EMAIL_FIELD.test(`${e.label} ${e.placeholder || ""}`)).length;
  for (const e of fields) {
    const mailField = EMAIL_FIELD.test(`${e.label} ${e.placeholder || ""}`);
    const searchField = e.role === "searchbox" || SEARCH_FIELD.test(`${e.label} ${e.placeholder || ""}`);
    // A search box is only typed into when the goal asks to search: "open the pricing section" is not a query.
    if (searchField && !searchWanted) continue;
    if (!touched(`TYPE_TEXT|${e.label}|`)) for (const value of values) {
      if (mailField !== (EMAIL.test(value) && mailFields > 0)) continue; // emails go to email fields only
      list.push({
        kind: "fill", element: e, operation: "TYPE_TEXT", text: value, key: `TYPE_TEXT|${e.label}|${value}`,
        // Two readings, combined: the loose one finds the right value, the strict one vetoes stray words.
        questions: [
          `Should ${describe(e)} be filled with "${value}" to carry out the user's request?`,
          searchField
            ? `Is "${value}" exactly what the user's request wants to search for: the whole search, with no extra words?`
            : `Is "${value}" exactly the value the user's request gives for ${describe(e)}: the whole value, with no extra words?`,
        ],
      });
    }
    if (e.value) list.push({
      kind: "nav", element: e, operation: "PRESS_ENTER", key: `PRESS_ENTER|${e.label}|${e.value}`,
      label: `Press Enter in ${describe(e)}, which holds "${clip(e.value, 60)}"`,
    });
  }

  for (const e of ordered.filter((e) => e.tag === "select" && e.options?.length)) {
    if (touched(`SELECT|${e.label}|`)) continue; // set once per run
    // A long list (countries, years...) is only asked about for options sharing a word with the goal.
    const long = e.options.length > 8;
    e.options.forEach((o, i) => {
      if (o.disabled || o.selected || i >= MAX_OPTIONS) return;
      if (long && !overlap(stems(o.label), goalStems)) return;
      list.push({
        kind: "fill", element: e, operation: "SELECT", option: { number: i + 1, label: o.label, value: o.value },
        key: `SELECT|${e.label}|${o.value}`,
        question: `Does the user's request ask to choose "${clip(o.label, 60)}" in ${describe(e)}?`,
      });
    });
  }

  for (const e of ordered.filter((e) => TOGGLE_ROLES.has(e.role))) {
    const checked = isChecked(e);
    if (checked && e.role === "radio") continue; // a radio cannot be unticked by clicking it
    list.push({
      kind: "fill", element: e, operation: "CLICK", key: `TOGGLE|${e.role}|${e.label}`,
      question: checked
        ? `Does the user's request ask to untick or turn off ${describe(e)}?`
        : `Does the user's request ask to tick, select or turn on ${describe(e)}?`,
    });
  }

  const isField = (e) => TEXT_ROLES.has(e.role) || (e.role === "combobox" && e.tag !== "select");
  const clickables = ordered.filter((e) => !TOGGLE_ROLES.has(e.role) && !isField(e) && e.tag !== "select" && (e.label || e.href));
  for (const e of clickables) list.push({
    kind: "nav", element: e, operation: "CLICK", key: `CLICK|${e.role}|${e.label}|${e.href || ""}`,
    label: `Click ${describe(e)}`,
  });

  // Sections: scroll a heading into view. Needs a client that sends heading indexes.
  for (const h of (state.headings || []).filter((h) => Number.isInteger(h.index) && h.text)) list.push({
    kind: "nav", section: h, operation: "SCROLL_TO", key: `SCROLL_TO|${h.text}`,
    label: `Scroll to the section "${clip(h.text, 80)}"`,
  });

  const tried = new Set(keys);
  for (const c of list) c.tried = tried.has(c.key);

  // Shortlist the clicks: actions already taken (the DONE check needs them), then those sharing words
  // with the goal, then sections, then what is on screen, then the rest in page order.
  const navs = list.filter((c) => c.kind === "nav");
  navs.forEach((c, i) => {
    const words = overlap(stems(c.label), goalStems);
    c.rank = (c.tried ? 1e6 : 0) + words * 1e4 + (c.section ? 1e3 : 0) + (c.element?.in_viewport ? 500 : 0) - i;
  });
  const keep = new Set(navs.sort((a, b) => b.rank - a.rank).slice(0, MAX_NAVS));
  return list.filter((c) => c.kind !== "nav" || keep.has(c));
}

// The action the client performs, in the shape it has always received.
function toAction(c, reason) {
  const action = { operation: c.operation, key: c.key };
  if (c.element) {
    action.target = c.element.index;
    action.element = { role: c.element.role, tag: c.element.tag, label: c.element.label };
  }
  if (c.section) {
    action.target = c.section.index;
    action.element = { role: "heading", tag: `h${c.section.level || ""}`, label: c.section.text };
  }
  if (c.text) action.text = c.text;
  if (c.option) action.option = c.option;
  action.reason = reason;
  return action;
}

// One value per field and one field per value: take the highest-scoring pairs first.
function assignFills(fills) {
  const usedFields = new Set(), usedValues = new Set(), kept = [];
  for (const c of [...fills].sort((a, b) => b.score - a.score)) {
    const field = c.element.index, value = c.operation === "TYPE_TEXT" ? c.text : null;
    if (usedFields.has(field) || (value && usedValues.has(value))) continue;
    usedFields.add(field);
    if (value) usedValues.add(value);
    kept.push(c);
  }
  return kept;
}

export async function nextAction({ state, goal, history = [], settings }) {
  if (!Array.isArray(state?.elements) || typeof goal !== "string" || !goal.trim()) {
    throw new ActError("Need a page state with elements, and a goal.");
  }
  if (!Array.isArray(history)) history = [];
  const started = performance.now();
  const all = candidates(state, goal, history);
  const fills = all.filter((c) => c.kind === "fill" && !c.tried);
  const navs = all.filter((c) => c.kind === "nav");
  navs.forEach((c, i) => { c.id = `A${i + 1}`; });

  // Two sets of questions, asked in parallel:
  //  - fills are about the request alone ("does it give this value for that field?"). Page context and
  //    past steps only blur that, and repeats are already ruled out above, so they read the request only.
  //  - clicks and "done" are judged against the page, the steps so far, and every other possible click.
  const fillQuestions = {};
  fills.forEach((c, i) => (c.questions || [c.question]).forEach((q, j) => { fillQuestions[`f${i}_${j}`] = q; }));
  const pageQuestions = { done: "Do the steps already done fully carry out the user's request, so nothing is left to do?" };
  navs.forEach((c, i) => {
    pageQuestions[`b${i}`] = `Is action ${c.id} (${c.label}) the single best next action for the user's request, better than every other listed action?`;
  });
  const [fillResult, pageResult] = await Promise.all([
    fills.length ? scoreQuestions({ state: `User request: ${goal.trim()}`, questions: fillQuestions, settings }) : { scores: {} },
    scoreQuestions({ state: describeState({ state, goal, history, navs }), questions: pageQuestions, settings }),
  ]);
  const model = pageResult.model;
  const asked = Object.keys(fillQuestions).length + Object.keys(pageQuestions).length;
  const scores = { ...fillResult.scores, ...pageResult.scores };
  fills.forEach((c, i) => {
    const parts = (c.questions || [c.question]).map((_, j) => scores[`f${i}_${j}`]);
    c.score = parts.reduce((a, b) => a * b, 1) ** (1 / parts.length); // geometric mean
  });
  navs.forEach((c, i) => { c.score = scores[`b${i}`]; });

  const top = (list) => list.reduce((a, c) => (!a || c.score > a.score ? c : a), null);
  // Fields the goal names are set top to bottom, the way a person fills a form.
  const fill = assignFills(fills.filter((c) => c.score >= FILL_MIN)).sort((a, b) => a.element.index - b.element.index)[0];
  const bestNav = top(navs), nav = top(navs.filter((c) => !c.tried)), done = scores.done;
  const f = (n) => (n ?? 0).toFixed(2);
  const finish = (action, score = null) => ({ ...action, score, model, questions: asked, latency_ms: Math.round(performance.now() - started) });

  // 1. The goal names a value for a field (or a box to tick) that is not set yet: set it first.
  if (fill) return finish(toAction(fill, `The request names this (${f(fill.score)}).`), fill.score);
  // 2. The best step for the goal has already been taken, or System One says the goal is met.
  if (history.length && bestNav?.tried && bestNav.score >= NAV_MIN) return finish({ operation: "DONE", reason: `Already did the best step: ${bestNav.label} (${f(bestNav.score)}).` }, bestNav.score);
  if (history.length && done >= DONE_MIN) return finish({ operation: "DONE", reason: `The request looks carried out (${f(done)}).` }, done);
  // 3. A click (or a section to scroll to) that moves toward the goal.
  if (nav && nav.score >= NAV_MIN) return finish(toAction(nav, `Best next step (${f(nav.score)}).`), nav.score);
  // 4. Nothing fits well: more of the page may load further down, otherwise take a weak match, otherwise stop.
  if (history.length && !all.some((c) => !c.tried)) return finish({ operation: "DONE", reason: "Nothing left to do on this page." });
  const scroll = state.scroll || {}, viewport = state.viewport || {};
  const canScroll = (scroll.y || 0) + (viewport.h || 0) < (scroll.height || 0) - 2;
  if (canScroll && history.at(-1)?.operation !== "SCROLL_DOWN") return finish({ operation: "SCROLL_DOWN", reason: `Nothing on screen matches well (best ${f(nav?.score)}); looking further down.` });
  if (nav && nav.score >= NAV_WEAK) return finish(toAction(nav, `Closest match (${f(nav.score)}).`), nav.score);
  if (!all.length && history.at(-1)?.operation !== "WAIT") return finish({ operation: "WAIT", reason: "Nothing to act on yet." });
  return finish({ operation: "BLOCKED", reason: `No action matches the request (best ${f(nav?.score)}).` }, nav?.score ?? null);
}
