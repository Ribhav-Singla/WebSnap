# HTML for the dashboard pages. Styles are in dashboard.css. Every value from outside goes through esc().
import os
import re
import time
from datetime import datetime

from app.logging.costs import log_inr

STARTED = time.time()


def esc(value):
    return re.sub(r"[&<>\"']", lambda m: f"&#{ord(m[0])};", "" if value is None else str(value))


# 1/2/2027, 3:04:05 PM in the server's time zone.
def local_time(at):
    if at is None:
        return ""
    at = at.astimezone()
    return f"{at.month}/{at.day}/{at.year}, {at.hour % 12 or 12}:{at:%M:%S} {'AM' if at.hour < 12 else 'PM'}"


# Runs before the first paint, so a saved or system dark theme does not flash light.
THEME = """try{var t=localStorage.getItem("theme")}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")"""
TOGGLE = """const r=document.documentElement;r.dataset.theme=r.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('theme',r.dataset.theme)}catch(e){}"""


def theme_button(class_name=""):
    return f"""<button type="button" class="theme {class_name}" onclick="{TOGGLE}" aria-label="Switch between light and dark theme">
  <svg class="sun" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
  <svg class="moon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.500z"/></svg>
</button>"""


def page(title, body):
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)} · Rivkit server</title>
<script>{THEME}</script>
<link rel="stylesheet" href="/dashboard/dashboard.css">
</head><body>{body}</body></html>"""


# How long this server process has been running, longest two units only: "3d 4h", "12m 05s".
def duration(seconds):
    seconds = int(seconds)
    d, h, m, s = seconds // 86400, seconds // 3600 % 24, seconds // 60 % 60, seconds % 60
    if d:
        return f"{d}d {h}h"
    if h:
        return f"{h}h {m:02}m"
    if m:
        return f"{m}m {s:02}s"
    return f"{s}s"


def uptime():
    since = local_time(datetime.fromtimestamp(STARTED))
    return f"""<span class="uptime" title="This server process started {esc(since)}">
    <span class="dot"></span>Up {esc(duration(time.time() - STARTED))}</span>"""


def nav(active):
    def current(name):
        return ' aria-current="page"' if active == name else ""

    return f"""<header class="top"><div class="wrap">
  <span class="brand">Rivkit</span>
  <nav aria-label="Main">
    <a href="/dashboard"{current("logs")}>Logs</a>
    <a href="/dashboard/settings"{current("settings")}>Settings</a>
  </nav>
  {uptime()}
  {theme_button()}
  <form method="post" action="/dashboard/logout"><button class="btn quiet small">Log out</button></form>
</div></header>"""


def rupees(n):
    return f"₹{n:.4f}"


def cost_cell(log):
    cost = log_inr(log)
    if cost is None:
        return '<span title="No cost recorded">–</span>'
    if log.get("costUsd") is not None:
        source = f"OpenRouter: ${log['costUsd']:.6f}"
    elif log.get("audioSeconds"):
        source = f"Bakbak, before GST: {log['audioSeconds']} s of audio in {log['requests']} requests"
    else:
        source = "Bakbak, before GST"
    return f'<span title="{esc(source)}">{rupees(cost)}</span>'


def status_class(status):
    return "bad" if status >= 500 else "warn" if status >= 400 else "ok"


def login_page(error=""):
    alert = f'<div class="alert bad" role="alert">{esc(error)}</div>' if error else ""
    return page("Log in", f"""<div class="login">
  {theme_button("login-theme")}
  <form class="card form" method="post" action="/dashboard/login">
    <div class="brand">Rivkit</div>
    <h1>Server dashboard</h1>
    {alert}
    <div class="field"><label for="user">Username</label><input id="user" name="user" autocomplete="username" required autofocus></div>
    <div class="field"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required></div>
    <button class="btn">Log in</button>
  </form></div>""")


def log_row(log):
    get = log.get
    operation = f'<span class="op">{esc(get("operation"))}</span> {esc(get("target"))}' if get("operation") else ""
    return f"""<tr>
    <td class="nowrap num">{esc(local_time(get("at")))}</td>
    <td><span class="badge {status_class(log["status"])}">{esc(log["status"])}</span></td>
    <td class="nowrap">{esc(get("origin"))}</td>
    <td class="goal">{esc(get("goal"))}</td>
    <td class="num">{esc(get("step"))}</td>
    <td class="nowrap">{operation}</td>
    <td class="reason{" error" if get("error") else ""}">{esc(get("error") or get("reason"))}</td>
    <td class="nowrap num">{esc(get("ms"))} ms</td>
    <td class="nowrap num">{cost_cell(log)}</td></tr>"""


def logs_page(logs, *, status="", q=""):
    rows = "".join(log_row(log) for log in logs) or '<tr><td class="empty" colspan="9">No logs yet.</td></tr>'
    total = sum(log_inr(log) or 0 for log in logs)
    return page("Logs", f"""{nav("logs")}<main class="wrap">
    <div class="page-head">
      <div><h1>Logs</h1><div class="muted">Newest {len(logs)} requests · recorded cost {rupees(total)}</div></div>
      <form class="filters">
        <input name="q" aria-label="Search goals" placeholder="Search goals" value="{esc(q)}">
        <input name="status" aria-label="Status code" placeholder="Status, e.g. 500" value="{esc(status)}">
        <button class="btn">Filter</button>
      </form>
    </div>
    <div class="card table-wrap"><table>
      <thead><tr><th>Time</th><th>Status</th><th>Origin</th><th>Goal</th><th>Step</th><th>Action</th><th>Reason / error</th><th>Took</th><th>Cost</th></tr></thead>
      <tbody>{rows}</tbody>
    </table></div></main>""")


def secret_field(id, name, value, hint=""):
    hint = hint and f'<span class="hint">{hint}</span>'
    show = (f"const i=document.getElementById('{id}');const show=i.type==='password';"
            "i.type=show?'text':'password';this.textContent=show?'Hide':'Show'")
    return f"""<div class="field"><label for="{id}">{name}{hint}</label>
      <div class="secret">
        <input id="{id}" name="{name}" type="password" autocomplete="off" spellcheck="false" value="{esc(value)}" placeholder="Not set">
        <button type="button" class="btn quiet" onclick="{show}">Show</button>
      </div></div>"""


def settings_page(s, *, saved=False, refreshed=False):
    saved_alert = '<div class="alert ok" role="status">Saved and applied.</div>' if saved else ""
    refreshed_alert = '<div class="alert ok" role="status">Reloaded from MongoDB. This instance is using the values below.</div>' if refreshed else ""
    return page("Settings", f"""{nav("settings")}<main class="wrap">
  <div class="page-head">
    <div><h1>Settings</h1>
      <div class="muted">Stored in MongoDB, collection <code>{esc(os.environ.get("MONGODB_SETTINGS_COLLECTION") or "serviceSettings")}</code>.
      Saving applies at once on this instance. Any other instance picks the change up within 30 seconds.
      Last saved {esc(local_time(s.updated_at) or "never")}.</div></div>
    <form method="post" action="/dashboard/settings/refresh">
      <button class="btn quiet" title="Re-read the settings from MongoDB now, without waiting for the cache to expire">Apply now</button>
    </form>
  </div>
  <form class="card form" method="post" action="/dashboard/settings">
    {saved_alert}
    {refreshed_alert}
    {secret_field("ork", "OPENROUTER_API_KEY", s["OPENROUTER_API_KEY"])}
    <div class="field"><label for="model">JEV_MODEL</label><input id="model" name="JEV_MODEL" value="{esc(s["JEV_MODEL"])}"></div>
    <div class="field"><label for="keys">CLIENT_KEYS<span class="hint">comma separated</span></label>
      <textarea id="keys" name="CLIENT_KEYS" rows="2">{esc(s["CLIENT_KEYS"])}</textarea></div>
    <div class="field"><label for="origins">ALLOWED_ORIGINS<span class="hint">comma separated</span></label>
      <textarea id="origins" name="ALLOWED_ORIGINS" rows="2">{esc(s["ALLOWED_ORIGINS"])}</textarea></div>
    {secret_field("bak", "BAKBAK_API_KEY", s["BAKBAK_API_KEY"], "speech for MicAgent")}
    <div class="field"><label for="voice">BAKBAK_VOICE_ID<span class="hint">optional; used when it speaks the user's language</span></label>
      <input id="voice" name="BAKBAK_VOICE_ID" value="{esc(s["BAKBAK_VOICE_ID"])}" placeholder="First voice for the language"></div>
    <button class="btn">Save</button>
  </form></main>""")
