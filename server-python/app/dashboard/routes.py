# /dashboard: log in, read the logs, edit the settings.
from pathlib import Path
from urllib.parse import parse_qsl

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse

from app.core.settings import SETTING_KEYS, get_settings, refresh_settings, save_settings
from app.core.web import read_body
from app.dashboard.auth import DASHBOARD_PASSWORD, DASHBOARD_USER, check_credentials, end_session, logged_in, start_session
from app.dashboard.views import login_page, logs_page, settings_page
from app.logging.logs import read_logs

NO_STORE = {"Cache-Control": "no-store"}  # the settings page holds the key: never cache it
HERE = Path(__file__).parent


# Runs before every page below: sends visitors who are not logged in to the login page.
async def guard(request: Request):
    if not DASHBOARD_USER or not DASHBOARD_PASSWORD:
        raise HTTPException(503, "Set DASHBOARD_USER and DASHBOARD_PASSWORD in server-python/.env.", NO_STORE)
    if request.url.path != "/dashboard/login" and not logged_in(request):
        raise HTTPException(302, headers={**NO_STORE, "Location": "/dashboard/login"})


public = APIRouter(prefix="/dashboard")
router = APIRouter(prefix="/dashboard", dependencies=[Depends(guard)])


def html(content, status=200):
    return HTMLResponse(content, status_code=status, headers=NO_STORE)


async def read_form(request):
    return dict(parse_qsl((await read_body(request, 100 * 1024)).decode(), keep_blank_values=True))


# The stylesheet and its fonts are public so the login page can use them.
@public.get("/dashboard.css")
async def css():
    return FileResponse(HERE / "dashboard.css", media_type="text/css", headers={"Cache-Control": "public, max-age=0"})


@public.get("/inter.woff2")
async def inter():
    return font("inter.woff2")


@public.get("/jetbrains-mono.woff2")
async def mono():
    return font("jetbrains-mono.woff2")


def font(name):
    return FileResponse(HERE / name, media_type="font/woff2", headers={"Cache-Control": "public, max-age=2592000"})


@router.get("/login")
async def login():
    return html(login_page())


@router.post("/login")
async def log_in(request: Request):
    form = await read_form(request)
    if not check_credentials(form.get("user"), form.get("password")):
        return html(login_page("Wrong username or password."), 401)
    response = RedirectResponse("/dashboard", 302, NO_STORE)
    start_session(request, response)
    return response


@router.post("/logout")
async def log_out(request: Request):
    response = RedirectResponse("/dashboard/login", 302, NO_STORE)
    end_session(request, response)
    return response


@router.get("")
async def logs(status: str = "", q: str = ""):
    return html(logs_page(await read_logs(status=status, q=q), status=status, q=q))


@router.get("/settings")
async def settings():
    return html(settings_page(await get_settings()))


@router.post("/settings")
async def save(request: Request):
    form = await read_form(request)
    values = {key: form.get(key) for key in SETTING_KEYS}
    for key in ("OPENROUTER_API_KEY", "BAKBAK_API_KEY"):
        if not (values[key] or "").strip():
            del values[key]  # an emptied field keeps the current key
    await save_settings(values)
    return html(settings_page(await get_settings(), saved=True))


# "Apply now": re-read the settings from MongoDB instead of waiting for the cache to expire.
@router.post("/settings/refresh")
async def refresh():
    return html(settings_page(await refresh_settings(), refreshed=True))
