// npm run seed: copy OPENROUTER_API_KEY, JEV_MODEL, CLIENT_KEYS and ALLOWED_ORIGINS from .env into MongoDB,
// replacing the stored values. Keys missing or empty in .env keep their stored value.
import { db } from "./db.js";
import { saveSettings, getSettings, SETTING_KEYS } from "./settings.js";

const values = Object.fromEntries(SETTING_KEYS.filter((k) => process.env[k]?.trim()).map((k) => [k, process.env[k]]));
if (!Object.keys(values).length) {
  console.log("Nothing to seed: none of", SETTING_KEYS.join(", "), "is set in .env.");
  process.exit(1);
}

await saveSettings(values);
const s = await getSettings();
console.log(`Seeded ${Object.keys(values).join(", ")}.`);
console.log(`Stored: model ${s.JEV_MODEL}, ${s.clientKeys.size} client key(s), origins ${s.origins.join(", ") || "(none)"}, OpenRouter key ${s.OPENROUTER_API_KEY ? `ends in …${s.OPENROUTER_API_KEY.slice(-4)}` : "not set"}.`);
(await db()).client.close();
