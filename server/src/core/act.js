// POST /act { state, goal, history, voice?, conversation? } -> one action.
// voice { lang } marks a spoken goal: the last action then carries "say", a reply to speak in that language.
// Browsers authenticate with a client key (Authorization: Bearer pk_...). Every call is logged to MongoDB.
import express from "express";
import cors from "cors";
import { nextAction, ActError } from "./agent.js";
import { getSettings } from "./settings.js";
import { writeLog } from "../logging/logs.js";
import { addModelCost, endRun } from "../logging/costs.js";

export const act = express.Router();

export const clientCors = cors((req, done) => {
  getSettings().then(
    // maxAge: browsers remember the preflight for 2 hours (the most Chrome allows), which saves a round trip per call.
    (s) => done(null, { origin: s.origins.includes("*") ? "*" : s.origins.length ? s.origins : false, maxAge: 7200 }),
    (error) => done(error),
  );
});

act.options("/act", clientCors);
act.post("/act", clientCors, express.json({ limit: "2mb" }), async (req, res) => {
  const started = Date.now();
  const { state, goal, history, voice, conversation } = req.body || {};
  const log = {
    origin: req.get("origin") || null,
    ip: req.ip,
    goal: typeof goal === "string" ? goal.slice(0, 2000) : null,
    step: Array.isArray(history) ? history.length + 1 : 1,
    url: state?.url ?? null,
  };
  const reply = (status, body, extra = {}) => {
    res.status(status).json(body);
    return writeLog({ ...log, ...extra, status, ms: Date.now() - started });
  };

  let settings;
  try {
    settings = await getSettings();
  } catch (error) {
    console.error(error);
    return res.status(503).json({ error: "Settings unavailable" }); // cannot log: the database is down
  }
  const key = req.get("authorization")?.replace(/^Bearer\s+/i, "");
  log.clientKey = key ? `…${key.slice(-4)}` : null;
  log.model = settings.JEV_MODEL;
  if (!settings.clientKeys.has(key)) return reply(401, { error: "Invalid client key" }, { error: "Invalid client key" });
  if (!settings.OPENROUTER_API_KEY) return reply(503, { error: "Server not configured" }, { error: "OPENROUTER_API_KEY is not set" });

  const caller = `${key} ${req.ip}`;
  try {
    const action = await nextAction({
      state, goal, history, voice, conversation, model: settings.JEV_MODEL, key: settings.OPENROUTER_API_KEY,
      onCost: (cost) => {
        if (typeof cost === "number") log.costUsd = cost; // logged even if the answer turns out unusable
        addModelCost({ caller, goal, step: log.step, cost });
      },
    });
    console.log(`${action.operation.padEnd(11)} ${action.target ?? ""} ${action.reason}`);
    if (action.operation === "DONE" || action.operation === "BLOCKED") endRun({ caller, goal, say: action.say });
    await reply(200, action, { operation: action.operation, target: action.target ?? null, reason: action.reason });
  } catch (error) {
    if (!(error instanceof ActError)) console.error(error);
    const status = error instanceof ActError ? 422 : 500;
    await reply(status, { error: error.message }, { error: error.message });
  }
});
