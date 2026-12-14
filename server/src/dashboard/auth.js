// Dashboard login: credentials from DASHBOARD_USER / DASHBOARD_PASSWORD in .env.
// The session is a signed cookie, so it needs no storage and works on serverless hosts.
import crypto from "node:crypto";

const COOKIE = "dash_session";
export const SESSION_MS = 12 * 60 * 60 * 1000;

export const { DASHBOARD_USER = "", DASHBOARD_PASSWORD = "" } = process.env;
// Changing the user or password signs everyone out.
const secret = crypto.createHash("sha256").update(`dashboard:${DASHBOARD_USER}:${DASHBOARD_PASSWORD}`).digest();

const sign = (value) => crypto.createHmac("sha256", secret).update(value).digest("base64url");

function same(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export const checkCredentials = (user, password) =>
  same(user || "", DASHBOARD_USER) & same(password || "", DASHBOARD_PASSWORD); // & on purpose: always compare both

function readCookie(req) {
  const match = (req.headers.cookie || "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  return match?.slice(COOKIE.length + 1);
}

export function loggedIn(req) {
  const [expires, mac] = (readCookie(req) || "").split(".");
  return Boolean(expires && mac && same(mac, sign(expires)) && Number(expires) > Date.now());
}

function setCookie(req, res, value, maxAge) {
  const secure = req.secure || req.get("x-forwarded-proto") === "https" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${COOKIE}=${value}; Path=/dashboard; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`);
}

export function startSession(req, res) {
  const expires = String(Date.now() + SESSION_MS);
  setCookie(req, res, `${expires}.${sign(expires)}`, SESSION_MS / 1000);
}

export const endSession = (req, res) => setCookie(req, res, "", 0);
