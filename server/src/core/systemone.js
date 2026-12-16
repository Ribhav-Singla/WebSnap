// Scores yes/no questions about a state with the Jev System One API.
// The API never writes text: for each question it returns one 0..1 score ("noul").
// Returns what the API returns: { model, answers: { <key>: { type, noul } }, usage }.
const MAX_QUESTIONS = 20; // per call to POST /systemone from a browser
const MAX_STATE = 20000;
const CHUNK = 60; // questions per upstream request when the agent asks many at once
const PARALLEL = 6; // upstream requests in flight at once

export class SystemOneError extends Error {}

// Questions go to the API as { <key>: { type, instructions } }.
// Callers may also send a plain string, which means a "noul" question.
export function normalizeQuestions(questions, max = MAX_QUESTIONS) {
  if (!questions || typeof questions !== "object" || Array.isArray(questions)) {
    throw new SystemOneError("questions must be an object of question keys.");
  }
  const entries = Object.entries(questions);
  if (!entries.length) throw new SystemOneError("Send at least one question.");
  if (entries.length > max) throw new SystemOneError(`At most ${max} questions per call.`);
  return Object.fromEntries(entries.map(([key, value]) => {
    const instructions = typeof value === "string" ? value : value?.instructions;
    if (typeof instructions !== "string" || !instructions.trim()) {
      throw new SystemOneError(`Question "${key}" has no instructions.`);
    }
    return [key, { type: value?.type || "noul", instructions: instructions.trim() }];
  }));
}

async function call({ state, questions, settings }) {
  const url = settings.SYSTEMONE_URL;
  if (!url) throw new SystemOneError("SYSTEMONE_URL is not set.");
  const headers = { "Content-Type": "application/json" };
  if (settings.SYSTEMONE_API_KEY) headers.Authorization = `Bearer ${settings.SYSTEMONE_API_KEY}`;
  const body = { state: state.slice(0, MAX_STATE), questions };
  if (settings.SYSTEMONE_MODEL) body.model = settings.SYSTEMONE_MODEL;

  let response;
  try {
    response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(120_000) });
  } catch (error) {
    throw new SystemOneError(`Could not reach the System One API: ${error.message}`);
  }
  const text = await response.text();
  if (!response.ok) throw new SystemOneError(`System One API returned HTTP ${response.status}: ${text.slice(0, 500)}`);
  try {
    return JSON.parse(text);
  } catch {
    throw new SystemOneError(`System One API did not return JSON: ${text.slice(0, 500)}`);
  }
}

// POST /systemone: a browser asks up to MAX_QUESTIONS questions directly.
export async function systemOne({ state, questions, settings }) {
  if (typeof state !== "string" || !state.trim()) throw new SystemOneError("Need a state to ask about.");
  const asked = normalizeQuestions(questions);
  const started = performance.now();
  const result = await call({ state, questions: asked, settings });
  return { ...result, latency_ms: Math.round(performance.now() - started) };
}

// The agent: any number of questions, split into chunks sent in parallel.
// Resolves to { model, scores: { <key>: 0..1 } }. A missing score counts as 0.
export async function scoreQuestions({ state, questions, settings }) {
  const entries = Object.entries(questions).map(([key, instructions]) => [key, { type: "noul", instructions }]);
  const chunks = [];
  for (let i = 0; i < entries.length; i += CHUNK) chunks.push(Object.fromEntries(entries.slice(i, i + CHUNK)));

  const scores = {};
  let model = settings.SYSTEMONE_MODEL || null;
  for (let i = 0; i < chunks.length; i += PARALLEL) {
    const results = await Promise.all(chunks.slice(i, i + PARALLEL).map((q) => call({ state, questions: q, settings })));
    for (const result of results) {
      model = result.model || model;
      for (const [key, answer] of Object.entries(result.answers || {})) {
        const v = Number(answer?.noul);
        scores[key] = Number.isFinite(v) ? v : 0;
      }
    }
  }
  for (const [key] of entries) scores[key] ??= 0;
  return { model, scores };
}
