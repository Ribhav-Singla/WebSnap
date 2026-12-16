// HTML for the dashboard pages. Styles are in dashboard.css. Every value from outside goes through esc().
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const page = (title, body) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Agent server</title>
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

const nav = (active) => `<header class="topbar">
  <span class="brand">Agent server</span>
  <a class="tab${active === "logs" ? " active" : ""}" href="/dashboard">Logs</a>
  <a class="tab${active === "settings" ? " active" : ""}" href="/dashboard/settings">Settings</a>
  ${uptime()}
  <form method="post" action="/dashboard/logout"><button class="btn ghost">Log out</button></form>
</header>`;

const statusClass = (s) => (s >= 500 ? "bad" : s >= 400 ? "warn" : "ok");

export const loginPage = (error = "") => page("Log in", `<div class="login">
  <form class="card form" method="post" action="/dashboard/login">
    <div class="brand">Agent server</div>
    ${error ? `<div class="alert bad">${esc(error)}</div>` : ""}
    <div class="field"><label for="user">Username</label><input id="user" name="user" autocomplete="username" required autofocus></div>
    <div class="field"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required></div>
    <button class="btn">Log in</button>
  </form></div>`);

export function logsPage(logs, { status = "", q = "" }) {
  const rows = logs.map((l) => `<tr>
    <td class="nowrap">${esc(l.at?.toLocaleString())}</td>
    <td><span class="badge ${statusClass(l.status)}">${esc(l.status)}</span></td>
    <td class="nowrap">${esc(l.origin)}</td>
    <td class="goal">${esc(l.goal)}</td>
    <td>${esc(l.step)}</td>
    <td class="nowrap">${l.operation ? `<span class="op">${esc(l.operation)}</span> ${esc(l.target ?? "")}` : ""}</td>
    <td class="reason${l.error ? " error" : ""}">${esc(l.error || l.reason)}</td>
    <td class="nowrap">${esc(l.ms)} ms</td></tr>`).join("");
  return page("Logs", `${nav("logs")}<main>
    <div class="page-head">
      <div><h1>Logs</h1><div class="muted">Newest ${logs.length} requests to /act and /systemone</div></div>
      <form class="filters">
        <input name="q" placeholder="Search goals" value="${esc(q)}">
        <input name="status" placeholder="Status, e.g. 500" value="${esc(status)}">
        <button class="btn">Filter</button>
      </form>
    </div>
    <div class="card table-wrap"><table>
      <thead><tr><th>Time</th><th>Status</th><th>Origin</th><th>Goal</th><th>Step</th><th>Action</th><th>Reason / error</th><th>Took</th></tr></thead>
      <tbody>${rows || '<tr><td class="empty" colspan="8">No logs yet.</td></tr>'}</tbody>
    </table></div></main>`);
}

export const settingsPage = (s, { saved = false, refreshed = false } = {}) => page("Settings", `${nav("settings")}<main>
  <div class="page-head">
    <div><h1>Settings</h1>
      <div class="muted">Stored in MongoDB, collection <code>${esc(process.env.MONGODB_SETTINGS_COLLECTION || "serviceSettings")}</code>.
      Saving applies at once on this instance. Any other instance picks the change up within 30 seconds.
      Last saved ${esc(s.updatedAt?.toLocaleString() || "never")}.</div></div>
    <form method="post" action="/dashboard/settings/refresh">
      <button class="btn ghost" title="Re-read the settings from MongoDB now, without waiting for the cache to expire">Apply now</button>
    </form>
  </div>
  <form class="card form" method="post" action="/dashboard/settings">
    ${saved ? '<div class="alert ok">Saved and applied.</div>' : ""}
    ${refreshed ? '<div class="alert ok">Reloaded from MongoDB. This instance is using the values below.</div>' : ""}
    <div class="field"><label for="sourl">SYSTEMONE_URL<span class="hint">the System One API that scores every decision</span></label>
      <input id="sourl" name="SYSTEMONE_URL" value="${esc(s.SYSTEMONE_URL)}"></div>
    <div class="field"><label for="somodel">SYSTEMONE_MODEL</label>
      <input id="somodel" name="SYSTEMONE_MODEL" value="${esc(s.SYSTEMONE_MODEL)}"></div>
    <div class="field"><label for="sokey">SYSTEMONE_API_KEY<span class="hint">leave empty if the API needs none</span></label>
      <div class="secret">
        <input id="sokey" name="SYSTEMONE_API_KEY" type="password" autocomplete="off" spellcheck="false" value="${esc(s.SYSTEMONE_API_KEY)}" placeholder="Not set">
        <button type="button" class="btn ghost" onclick="const i=document.getElementById('sokey');const show=i.type==='password';i.type=show?'text':'password';this.textContent=show?'Hide':'Show'">Show</button>
      </div></div>
    <div class="field"><label for="keys">CLIENT_KEYS<span class="hint">comma separated; any site may call the server, these keys are what grant access</span></label>
      <textarea id="keys" name="CLIENT_KEYS" rows="2">${esc(s.CLIENT_KEYS)}</textarea></div>
    <div class="actions"><button class="btn">Save</button></div>
  </form></main>`);
