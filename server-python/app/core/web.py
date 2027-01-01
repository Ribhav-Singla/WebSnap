# What /act and /speak share: CORS, reading the request, and one HTTP client for OpenRouter and Bakbak.
# (Express has these built in or as the "cors" package.)
import json

import httpx
from fastapi import Request, Response

from app.core.settings import get_settings

_http = None


# One client for the whole server, so connections are reused and calls start faster.
def http() -> httpx.AsyncClient:
    global _http
    if _http is None:
        _http = httpx.AsyncClient(follow_redirects=True, limits=httpx.Limits(max_connections=None, max_keepalive_connections=100))
    return _http


# The CORS headers for this request. ALLOWED_ORIGINS can change while the server runs,
# so FastAPI's own CORS middleware (a fixed list) does not fit.
async def cors_headers(request: Request) -> dict:
    origins = (await get_settings()).origins
    if "*" in origins:
        return {"Access-Control-Allow-Origin": "*"}
    origin = request.headers.get("origin")
    if origin in origins:
        return {"Access-Control-Allow-Origin": origin, "Vary": "Origin"}
    return {"Vary": "Origin"}


# The browser asks this first (OPTIONS) before it sends the real POST.
async def preflight(request: Request) -> Response:
    headers = await cors_headers(request)
    if "Access-Control-Allow-Origin" in headers:
        headers["Access-Control-Allow-Methods"] = "GET,HEAD,PUT,PATCH,POST,DELETE"
        headers["Access-Control-Max-Age"] = "7200"  # browsers remember this for 2 hours (the most Chrome allows), which saves a round trip per call
        if wanted := request.headers.get("access-control-request-headers"):
            headers["Access-Control-Allow-Headers"] = wanted
            headers["Vary"] = ", ".join(filter(None, [headers.get("Vary"), "Access-Control-Request-Headers"]))
    return Response(status_code=204, headers=headers)


def client_ip(connection) -> str | None:
    forwarded = connection.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return connection.client.host if connection.client else None


def client_key(request: Request) -> str | None:
    value = request.headers.get("authorization")
    if value is None:
        return None
    return value[7:].strip() if value[:7].lower() == "bearer " else value


def key_end(key) -> str | None:
    return f"…{key[-4:]}" if isinstance(key, str) and key else None


async def read_body(request: Request, limit: int) -> bytes:
    body = bytearray()
    async for chunk in request.stream():
        body += chunk
        if len(body) > limit:
            raise ValueError("Request body is too large")
    return bytes(body)


def _not_a_number(name):
    raise ValueError(f"{name} is not valid JSON")


# Half an emoji (text cut in the middle of one) is valid in JavaScript but cannot be sent or stored from Python: it becomes "?".
def parse_json(text):
    data = json.loads(text, parse_constant=_not_a_number)
    whole = json.dumps(data, ensure_ascii=False)
    try:
        whole.encode()
        return data
    except UnicodeEncodeError:
        return json.loads(whole.encode(errors="replace"))


# The JSON object in the request, or {} when there is none.
async def read_json(request: Request, limit: int) -> dict:
    body = await read_body(request, limit)
    if not body or "application/json" not in request.headers.get("content-type", ""):
        return {}
    data = parse_json(body)
    return data if isinstance(data, dict) else {}
