import { logInr } from "../logging/costs.js";

// HTML for the dashboard pages. Styles are in dashboard.css. Every value from outside goes through esc().
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Runs before the first paint, so a saved or system dark theme does not flash light.
const THEME = `try{var t=localStorage.getItem("theme")}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")`;
const TOGGLE = `const r=document.documentElement;r.dataset.theme=r.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('theme',r.dataset.theme)}catch(e){}`;

const themeButton = (className = "") => `<button type="button" class="theme ${className}" onclick="${TOGGLE}" aria-label="Switch between light and dark theme">
  <svg class="sun" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
  <svg class="moon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.500z"/></svg>
</button>`;

const page = (title, body) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Rivkit server</title>
<script>${THEME}</script>
<link rel="stylesheet" href="/dashboard/dashboard.css">
</head><body>${body}</body></html>`;

// How long this server process has been running, longest two units only: "3d 4h", "12m 05s".
const duration = (seconds) => {
  const d = Math.floor(seconds / 86400), h = Math.floor(seconds / 3600) % 24;
  const m = Math.floor(seconds / 60) % 60, sec = Math.floor(seconds) % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m) return `${m}m ${String(sec).padStart(2, "0")}s`;
  return `${sec}s`;
};

const uptime = () => {
  const seconds = process.uptime();
  const since = new Date(Date.now() - seconds * 1000);
  return `<span class="uptime" title="This server process started ${esc(since.toLocaleString())}">
    <span class="dot"></span>Up ${esc(duration(seconds))}</span>`;
};

const nav = (active) => {
  const current = (name) => (active === name ? ' aria-current="page"' : "");
  return `<header class="top"><div class="wrap">
  <span class="brand">Rivkit</span>
  <nav aria-label="Main">
    <a href="/dashboard"${current("logs")}>Logs</a>
    <a href="/dashboard/settings"${current("settings")}>Settings</a>
  </nav>
  ${uptime()}
  ${themeButton()}
  <form method="post" action="/dashboard/logout"><button class="btn quiet small">Log out</button></form>
</div></header>`;
};

const rupees = (n) => `₹${n.toFixed(4)}`;
function costCell(log) {
  const cost = logInr(log);
  if (typeof cost !== "number") return '<span title="No cost recorded">–</span>';
  const source = typeof log.costUsd === "number" ? `OpenRouter: $${log.costUsd.toFixed(6)}`
    : log.audioSeconds ? `Bakbak, before GST: ${log.audioSeconds} s of audio in ${log.requests} requests` : "Bakbak, before GST";
  return `<span title="${esc(source)}">${rupees(cost)}</span>`;
}

const statusClass = (s) => (s >= 500 ? "bad" : s >= 400 ? "warn" : "ok");

export const loginPage = (error = "") => page("Log in", `<div class="login">
  ${themeButton("login-theme")}
  <form class="card form" method="post" action="/dashboard/login">
    <div class="brand">Rivkit</div>
    <h1>Server dashboard</h1>
    ${error ? `<div class="alert bad" role="alert">${esc(error)}</div>` : ""}
    <div class="field"><label for="user">Username</label><input id="user" name="user" autocomplete="username" required autofocus></div>
    <div class="field"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required></div>
    <button class="btn">Log in</button>
  </form></div>`);

export function logsPage(logs, { status = "", q = "" }) {
  const rows = logs.map((l) => `<tr>
    <td class="nowrap num">${esc(l.at?.toLocaleString())}</td>
    <td><span class="badge ${statusClass(l.status)}">${esc(l.status)}</span></td>
    <td class="nowrap">${esc(l.origin)}</td>
    <td class="goal">${esc(l.goal)}</td>
    <td class="num">${esc(l.step)}</td>
    <td class="nowrap">${l.operation ? `<span class="op">${esc(l.operation)}</span> ${esc(l.target ?? "")}` : ""}</td>
    <td class="reason${l.error ? " error" : ""}">${esc(l.error || l.reason)}</td>
    <td class="nowrap num">${esc(l.ms)} ms</td>
    <td class="nowrap num">${costCell(l)}</td></tr>`).join("");
  const total = logs.reduce((sum, l) => sum + (logInr(l) ?? 0), 0);
  return page("Logs", `${nav("logs")}<main class="wrap">
    <div class="page-head">
      <div><h1>Logs</h1><div class="muted">Newest ${logs.length} requests · recorded cost ${rupees(total)}</div></div>
      <form class="filters">
        <input name="q" aria-label="Search goals" placeholder="Search goals" value="${esc(q)}">
        <input name="status" aria-label="Status code" placeholder="Status, e.g. 500" value="${esc(status)}">
        <button class="btn">Filter</button>
      </form>
    </div>
    <div class="card table-wrap"><table>
      <thead><tr><th>Time</th><th>Status</th><th>Origin</th><th>Goal</th><th>Step</th><th>Action</th><th>Reason / error</th><th>Took</th><th>Cost</th></tr></thead>
      <tbody>${rows || '<tr><td class="empty" colspan="9">No logs yet.</td></tr>'}</tbody>
    </table></div></main>`);
}

const secretField = (id, name, value, hint = "") => `<div class="field"><label for="${id}">${name}${hint && `<span class="hint">${hint}</span>`}</label>
      <div class="secret">
        <input id="${id}" name="${name}" type="password" autocomplete="off" spellcheck="false" value="${esc(value)}" placeholder="Not set">
        <button type="button" class="btn quiet" onclick="const i=document.getElementById('${id}');const show=i.type==='password';i.type=show?'text':'password';this.textContent=show?'Hide':'Show'">Show</button>
      </div></div>`;

export const settingsPage = (s, { saved = false, refreshed = false } = {}) => page("Settings", `${nav("settings")}<main class="wrap">
  <div class="page-head">
    <div><h1>Settings</h1>
      <div class="muted">Stored in MongoDB, collection <code>${esc(process.env.MONGODB_SETTINGS_COLLECTION || "serviceSettings")}</code>.
      Saving applies at once on this instance. Any other instance picks the change up within 30 seconds.
      Last saved ${esc(s.updatedAt?.toLocaleString() || "never")}.</div></div>
    <form method="post" action="/dashboard/settings/refresh">
      <button class="btn quiet" title="Re-read the settings from MongoDB now, without waiting for the cache to expire">Apply now</button>
    </form>
  </div>
  <form class="card form" method="post" action="/dashboard/settings">
    ${saved ? '<div class="alert ok" role="status">Saved and applied.</div>' : ""}
    ${refreshed ? '<div class="alert ok" role="status">Reloaded from MongoDB. This instance is using the values below.</div>' : ""}
    ${secretField("ork", "OPENROUTER_API_KEY", s.OPENROUTER_API_KEY)}
    <div class="field"><label for="model">JEV_MODEL</label><input id="model" name="JEV_MODEL" value="${esc(s.JEV_MODEL)}"></div>
    <div class="field"><label for="keys">CLIENT_KEYS<span class="hint">comma separated</span></label>
      <textarea id="keys" name="CLIENT_KEYS" rows="2">${esc(s.CLIENT_KEYS)}</textarea></div>
    <div class="field"><label for="origins">ALLOWED_ORIGINS<span class="hint">comma separated</span></label>
      <textarea id="origins" name="ALLOWED_ORIGINS" rows="2">${esc(s.ALLOWED_ORIGINS)}</textarea></div>
    ${secretField("bak", "BAKBAK_API_KEY", s.BAKBAK_API_KEY, "speech for MicAgent")}
    <div class="field"><label for="voice">BAKBAK_VOICE_ID<span class="hint">optional; used when it speaks the user's language</span></label>
      <input id="voice" name="BAKBAK_VOICE_ID" value="${esc(s.BAKBAK_VOICE_ID)}" placeholder="First voice for the language"></div>
    <button class="btn">Save</button>
  </form></main>`);
