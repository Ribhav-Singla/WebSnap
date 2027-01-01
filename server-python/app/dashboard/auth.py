# Dashboard login: credentials from DASHBOARD_USER / DASHBOARD_PASSWORD in .env.
# The session is a signed cookie, so it needs no storage and works on serverless hosts.
import base64
import hashlib
import hmac
import os
import time

COOKIE = "dash_session"
SESSION_SECONDS = 12 * 60 * 60

DASHBOARD_USER = os.environ.get("DASHBOARD_USER", "")
DASHBOARD_PASSWORD = os.environ.get("DASHBOARD_PASSWORD", "")
# Changing the user or password signs everyone out.
_secret = hashlib.sha256(f"dashboard:{DASHBOARD_USER}:{DASHBOARD_PASSWORD}".encode()).digest()


def _sign(value):
    return base64.urlsafe_b64encode(hmac.digest(_secret, value.encode(), "sha256")).rstrip(b"=").decode()


def _same(a, b):
    return hmac.compare_digest(a.encode(), b.encode())


def check_credentials(user, password):
    return _same(user or "", DASHBOARD_USER) & _same(password or "", DASHBOARD_PASSWORD)  # & on purpose: always compare both


def logged_in(request):
    expires, _, mac = request.cookies.get(COOKIE, "").partition(".")
    return bool(expires and mac and _same(mac, _sign(expires)) and int(expires) > time.time() * 1000)


def _set_cookie(request, response, value, max_age):
    https = (request.headers.get("x-forwarded-proto") or request.url.scheme).split(",")[0].strip() == "https"
    response.set_cookie(COOKIE, value, max_age=max_age, path="/dashboard", httponly=True, samesite="strict", secure=https)


def start_session(request, response):
    expires = str(int((time.time() + SESSION_SECONDS) * 1000))
    _set_cookie(request, response, f"{expires}.{_sign(expires)}", SESSION_SECONDS)


def end_session(request, response):
    _set_cookie(request, response, "", 0)
