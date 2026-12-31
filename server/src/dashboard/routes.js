// /dashboard: log in, read the logs, edit the settings.
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readLogs } from "../logging/logs.js";
import { getSettings, saveSettings, refreshSettings, SETTING_KEYS } from "../core/settings.js";
import { DASHBOARD_USER, DASHBOARD_PASSWORD, checkCredentials, loggedIn, startSession, endSession } from "./auth.js";
import { loginPage, logsPage, settingsPage } from "./views.js";

export const dashboard = express.Router();
dashboard.use(express.urlencoded({ extended: false }));

// The stylesheet and its fonts are public so the login page can use them.
const here = path.dirname(fileURLToPath(import.meta.url));
const css = path.join(here, "dashboard.css");
const inter = path.join(here, "inter.woff2");
const mono = path.join(here, "jetbrains-mono.woff2");
dashboard.get("/dashboard.css", (req, res) => res.type("css").sendFile(css));
dashboard.get("/inter.woff2", (req, res) => res.sendFile(inter, { maxAge: "30d" }));
dashboard.get("/jetbrains-mono.woff2", (req, res) => res.sendFile(mono, { maxAge: "30d" }));

dashboard.use((req, res, next) => {
  res.set("Cache-Control", "no-store"); // the settings page holds the key: never cache it
  if (!DASHBOARD_USER || !DASHBOARD_PASSWORD) return res.status(503).send("Set DASHBOARD_USER and DASHBOARD_PASSWORD in server/.env.");
  if (req.path === "/login" || loggedIn(req)) return next();
  res.redirect("/dashboard/login");
});

dashboard.get("/login", (req, res) => res.send(loginPage()));

dashboard.post("/login", (req, res) => {
  if (!checkCredentials(req.body.user, req.body.password)) return res.status(401).send(loginPage("Wrong username or password."));
  startSession(req, res);
  res.redirect("/dashboard");
});

dashboard.post("/logout", (req, res) => {
  endSession(req, res);
  res.redirect("/dashboard/login");
});

dashboard.get("/", async (req, res, next) => {
  try {
    const filters = { status: req.query.status || "", q: req.query.q || "" };
    res.send(logsPage(await readLogs(filters), filters));
  } catch (error) { next(error); }
});

dashboard.get("/settings", async (req, res, next) => {
  try { res.send(settingsPage(await getSettings())); } catch (error) { next(error); }
});

dashboard.post("/settings", async (req, res, next) => {
  try {
    const values = Object.fromEntries(SETTING_KEYS.map((k) => [k, req.body[k]]));
    for (const k of ["OPENROUTER_API_KEY", "BAKBAK_API_KEY"]) if (!values[k]?.trim()) delete values[k]; // an emptied field keeps the current key
    await saveSettings(values);
    res.send(settingsPage(await getSettings(), { saved: true }));
  } catch (error) { next(error); }
});

// "Apply now": re-read the settings from MongoDB instead of waiting for the cache to expire.
dashboard.post("/settings/refresh", async (req, res, next) => {
  try { res.send(settingsPage(await refreshSettings(), { refreshed: true })); } catch (error) { next(error); }
});
