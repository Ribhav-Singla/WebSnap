# POST /act { state, goal, history, voice?, conversation? } -> one action.
# voice { lang } marks a spoken goal: the last action then carries "say", a reply to speak in that language.
# Browsers authenticate with a client key (Authorization: Bearer pk_...). Every call is logged to MongoDB.
import time
import traceback

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, PlainTextResponse
from starlette.background import BackgroundTask

from app.core.agent import ActError, next_action
from app.core.settings import get_settings
from app.core.web import client_ip, client_key, cors_headers, key_end, preflight, read_json
from app.logging.costs import add_model_cost, end_run
from app.logging.logs import write_log

router = APIRouter()
router.add_api_route("/act", preflight, methods=["OPTIONS"])


@router.post("/act")
async def act(request: Request):
    started = time.monotonic()
    cors = await cors_headers(request)
    try:
        body = await read_json(request, limit=2 * 1024 * 1024)
    except ValueError as error:  # not JSON, or too large
        print(f"POST /act   bad request: {error}")
        return PlainTextResponse("Server error", status_code=500, headers=cors)
    state, goal, history = body.get("state"), body.get("goal"), body.get("history")
    ip = client_ip(request)
    log = {
        "origin": request.headers.get("origin"),
        "ip": ip,
        "goal": goal[:2000] if isinstance(goal, str) else None,
        "step": len(history) + 1 if isinstance(history, list) else 1,
        "url": state.get("url") if isinstance(state, dict) else None,
    }

    # The log is written after the answer is sent, so it does not slow the answer down.
    def reply(status, content, **extra):
        entry = {**log, **extra, "status": status, "ms": round((time.monotonic() - started) * 1000)}
        return JSONResponse(content, status_code=status, headers=cors, background=BackgroundTask(write_log, entry))

    settings = await get_settings()
    key = client_key(request)
    log["clientKey"] = key_end(key)
    log["model"] = settings["JEV_MODEL"]
    if key not in settings.client_keys:
        return reply(401, {"error": "Invalid client key"}, error="Invalid client key")
    if not settings["OPENROUTER_API_KEY"]:
        return reply(503, {"error": "Server not configured"}, error="OPENROUTER_API_KEY is not set")

    caller = f"{key} {ip}"

    def on_cost(cost):
        if isinstance(cost, (int, float)):
            log["costUsd"] = cost  # logged even if the answer turns out unusable
        add_model_cost(caller=caller, goal=goal, step=log["step"], cost=cost)

    try:
        action = await next_action(
            state=state, goal=goal, history=history, voice=body.get("voice"), conversation=body.get("conversation"),
            model=settings["JEV_MODEL"], key=settings["OPENROUTER_API_KEY"], on_cost=on_cost,
        )
    except ActError as error:
        return reply(422, {"error": str(error)}, error=str(error))
    except Exception as error:
        traceback.print_exc()
        return reply(500, {"error": str(error)}, error=str(error))
    operation, target = action["operation"], action.get("target")
    print(f"{operation:<11} {'' if target is None else target} {action['reason']}")
    if operation in ("DONE", "BLOCKED"):
        end_run(caller=caller, goal=goal, say=action.get("say"))
    return reply(200, action, operation=operation, target=target, reason=action["reason"])
