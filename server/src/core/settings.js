// Service settings live in MongoDB (collection serviceSettings, one document with _id "default").
// They are edited from the dashboard. Cached briefly so each request does not hit the database.
import { db } from "./db.js";

export const SETTING_KEYS = [
  "SYSTEMONE_URL",
  "SYSTEMONE_MODEL",
  "SYSTEMONE_API_KEY",
  "CLIENT_KEYS",
];
// Settings from the OpenRouter days. Saving the settings page deletes them from MongoDB.
// ALLOWED_ORIGINS is gone too: every origin is allowed, the client key is the gate.
const RETIRED_KEYS = ["OPENROUTER_API_KEY", "JEV_MODEL", "SYSTEMONE_PROVIDER", "SYSTEMONE_OPENROUTER_MODEL", "ALLOWED_ORIGINS"];
const DEFAULTS = {
  SYSTEMONE_URL: "https://ribhavsingla4-jevspace.hf.space/api/systemone",
  SYSTEMONE_MODEL: "jevos-v5",
  SYSTEMONE_API_KEY: "",
  CLIENT_KEYS: "",
};
const CACHE_MS = 30_000;
const ID = "default";

let cache;
let loadedAt = 0;

const collection = async () => (await db()).collection(process.env.MONGODB_SETTINGS_COLLECTION || "serviceSettings");
const list = (text) =>
  String(text || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

export async function getSettings() {
  if (cache && Date.now() - loadedAt < CACHE_MS) return cache;
  const col = await collection();
  let doc = await col.findOne({ _id: ID });
  if (!doc) {
    // First run: start from any values still in .env, so moving to MongoDB loses nothing.
    doc = { _id: ID, updatedAt: new Date() };
    for (const key of SETTING_KEYS)
      doc[key] = process.env[key] || DEFAULTS[key];
    await col.insertOne(doc).catch((error) => {
      if (error.code !== 11000) throw error;
    });
  }
  const values = Object.fromEntries(
    SETTING_KEYS.map((k) => [k, doc[k] ?? DEFAULTS[k]]),
  );
  cache = {
    ...values,
    clientKeys: new Set(list(values.CLIENT_KEYS)),
    updatedAt: doc.updatedAt,
  };
  loadedAt = Date.now();
  return cache;
}

// Drop the cache and read straight from MongoDB, so a change made elsewhere
// (another instance, or the database directly) takes effect on this one at once.
export async function refreshSettings() {
  cache = undefined;
  loadedAt = 0;
  return getSettings();
}

export async function saveSettings(values) {
  const update = { updatedAt: new Date() };
  for (const key of SETTING_KEYS)
    if (typeof values[key] === "string") update[key] = values[key].trim();
  await (
    await collection()
  ).updateOne({ _id: ID }, { $set: update, $unset: Object.fromEntries(RETIRED_KEYS.map((k) => [k, ""])) }, { upsert: true });
  cache = undefined;
}
