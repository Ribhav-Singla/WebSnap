// Prints what each run costs. OpenRouter reports its cost in USD. Bakbak reports none, so it is worked out
// from its rates in INR, before 18% GST (the Billing page of https://bakbak.getraya.app, checked 1 Jan 2027).
// Runs are kept in memory, so on serverless a run spread over several instances shows partial totals.
const SPEECH_INR_PER_1K_CHARS = { standard: 0.39, m1: 0.69 }; // text to speech, by voice model
const LISTEN_INR_PER_MINUTE = 0.39; // speech to text with the default model, billed per second
const USD_TO_INR = Number(process.env.USD_TO_INR) || 93.77; // approximate, set USD_TO_INR to change it
const KEEP_MS = 10 * 60_000;

const runs = new Map(); // caller + goal -> run in progress
const replies = new Map(); // caller + reply text -> finished run, waiting to be spoken

const usd = (n) => `$${n.toFixed(6)}`;
const inr = (n) => `₹${n.toFixed(4)}`;

// What Bakbak charges for speaking this text, in INR. An unknown model counts at the highest rate.
export const speechInr = (text, model) =>
  ([...text].length / 1000) * (SPEECH_INR_PER_1K_CHARS[model] ?? Math.max(...Object.values(SPEECH_INR_PER_1K_CHARS)));

// What Bakbak charges for transcribing this many seconds of audio, in INR.
export const listenInr = (seconds) => (seconds / 60) * LISTEN_INR_PER_MINUTE;

// The cost of one log entry in INR: costUsd from OpenRouter or costInr from Bakbak. undefined when it is not known.
export const logInr = ({ costUsd, costInr }) => (typeof costUsd === "number" ? costUsd * USD_TO_INR : costInr);
const id = (...parts) => JSON.stringify(parts);

function forgetOld() {
  for (const map of [runs, replies])
    for (const [key, run] of map) if (Date.now() - run.at > KEEP_MS) map.delete(key);
}

// One model call. cost is undefined when OpenRouter did not report it.
export function addModelCost({ caller, goal, step, cost }) {
  forgetOld();
  const key = id(caller, goal);
  const run = (step > 1 && runs.get(key)) || { usd: 0, calls: 0, unknown: 0 };
  run.at = Date.now();
  run.calls++;
  if (typeof cost === "number") run.usd += cost;
  else run.unknown++;
  runs.set(key, run);
  console.log(`COST        step ${step}: ${typeof cost === "number" ? usd(cost) : "not reported"} | run so far: ${usd(run.usd)}`);
}

// The run ended with DONE or BLOCKED. say is the reply the mic agent will speak next, if any.
export function endRun({ caller, goal, say }) {
  const key = id(caller, goal);
  const run = runs.get(key);
  if (!run) return;
  runs.delete(key);
  if (say) replies.set(id(caller, say), run); // the total is printed after /speak
  console.log(`COST        ${say ? "OpenRouter" : "TOTAL"}: ${modelCost(run)}`);
}

// Bakbak spoke this text. Interrupted replies count in full, as the whole text was sent.
export function addSpeechCost({ caller, text, model }) {
  const chars = [...text].length;
  const speech = speechInr(text, model);
  console.log(`COST        Bakbak: ${inr(speech)} (${chars} characters, ${model} voice)`);
  const key = id(caller, text);
  const run = replies.get(key);
  if (!run) return;
  replies.delete(key);
  console.log(`COST        TOTAL: ${inr(run.usd * USD_TO_INR + speech)} = OpenRouter ${modelCost(run)} + Bakbak ${inr(speech)}`);
}

const modelCost = (run) => `${usd(run.usd)} (≈ ${inr(run.usd * USD_TO_INR)}, model calls: ${run.calls}${run.unknown ? `, ${run.unknown} without a reported cost` : ""})`;
