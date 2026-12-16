// POST /act       { state, goal, history } -> one action, chosen from System One scores.
// POST /systemone  { state, questions }      -> a 0..1 score per question.
// Browsers authenticate with a client key (Authorization: Bearer pk_...). Every call is logged to MongoDB.
import express from "express";
import cors from "cors";
import { nextAction, ActError } from "./agent.js";
import { systemOne, SystemOneError } from "./systemone.js";
import { getSettings } from "./settings.js";
import { writeLog } from "../logging/logs.js";

export const act = express.Router();

// Any site may call the agent; the client key (checked in each route) is what grants access.
// The origin is reflected rather than "*", so it also works if a client ever sends credentials.
const actCors = cors({ origin: true, maxAge: 86400 });

// For now no client key is needed: any caller may use /act and /systemone. A key that is sent is
// still logged. Set this to true to require one of CLIENT_KEYS again.
const REQUIRE_CLIENT_KEY = false;
const keyRejected = (settings, key) => REQUIRE_CLIENT_KEY && !settings.clientKeys.has(key);

act.options("/act", actCors);
act.post("/act", actCors, express.json({ limit: "2mb" }), async (req, res) => {
  const started = Date.now();
  const { state, goal, history } = req.body || {};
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
  log.model = settings.SYSTEMONE_MODEL;
  if (keyRejected(settings, key)) return reply(401, { error: "Invalid client key" }, { error: "Invalid client key" });
  if (!settings.SYSTEMONE_URL) return reply(503, { error: "Server not configured" }, { error: "SYSTEMONE_URL is not set" });

  try {
    const action = await nextAction({ state, goal, history, settings });
    console.log(`${action.operation.padEnd(11)} ${action.target ?? ""} ${action.reason}`);
    await reply(200, action, { operation: action.operation, target: action.target ?? null, reason: action.reason });
  } catch (error) {
    const known = error instanceof ActError || error instanceof SystemOneError;
    if (!known) console.error(error);
    const status = error instanceof ActError ? 422 : error instanceof SystemOneError ? 502 : 500;
    await reply(status, { error: error.message }, { error: error.message });
  }
});

act.options("/systemone", actCors);
act.post("/systemone", actCors, express.json({ limit: "1mb" }), async (req, res) => {
  const started = Date.now();
  const { state, questions } = req.body || {};
  const log = {
    route: "/systemone",
    origin: req.get("origin") || null,
    ip: req.ip,
    goal: typeof state === "string" ? state.slice(0, 2000) : null, // the dashboard lists this column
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
    return res.status(503).json({ error: "Settings unavailable" });
  }
  const key = req.get("authorization")?.replace(/^Bearer\s+/i, "");
  log.clientKey = key ? `…${key.slice(-4)}` : null;
  if (keyRejected(settings, key)) return reply(401, { error: "Invalid client key" }, { error: "Invalid client key" });

  try {
    const result = await systemOne({ state, questions, settings });
    log.model = result.model;
    await reply(200, result, {
      operation: "SYSTEMONE",
      reason: Object.entries(result.answers || {}).map(([k, v]) => `${k} ${v.noul?.toFixed?.(2) ?? v.noul}`).join(", "),
    });
  } catch (error) {
    if (!(error instanceof SystemOneError)) console.error(error);
    const status = error instanceof SystemOneError ? 422 : 500;
    await reply(status, { error: error.message }, { error: error.message });
  }
});
