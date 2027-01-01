# POST /speak { text, lang } -> streamed 24 kHz 16-bit mono PCM.
import asyncio
import time
import traceback
from contextlib import aclosing

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, PlainTextResponse, Response
from starlette.background import BackgroundTask

from app.core.settings import get_settings
from app.core.web import client_ip, client_key, cors_headers, key_end, preflight, read_json
from app.logging.costs import add_speech_cost, speech_inr
from app.logging.logs import write_log
from app.voice.bakbak import VoiceError, is_lang, speak as synthesize

MAX_TEXT = 600
TIMEOUT_SECONDS = 60

router = APIRouter()
router.add_api_route("/speak", preflight, methods=["OPTIONS"])


@router.post("/speak")
async def speak(request: Request):
    started = time.monotonic()
    cors = await cors_headers(request)
    try:
        body = await read_json(request, limit=16 * 1024)
    except ValueError as error:  # not JSON, or too large
        print(f"POST /speak bad request: {error}")
        return PlainTextResponse("Server error", status_code=500, headers=cors)
    text, lang = body.get("text"), body.get("lang")
    key, ip = client_key(request), client_ip(request)
    log = {"origin": request.headers.get("origin"), "ip": ip, "clientKey": key_end(key), "operation": "SPEAK"}

    async def done(status, error=None, **cost):
        entry = {**log, "status": status, "ms": round((time.monotonic() - started) * 1000), **cost}
        await write_log({**entry, "error": error} if error else entry)

    def refuse(status, error):
        return JSONResponse({"error": error}, status_code=status, headers=cors, background=BackgroundTask(done, status, error))

    settings = await get_settings()
    if key not in settings.client_keys:
        return refuse(401, "Invalid client key")
    if not settings["BAKBAK_API_KEY"]:
        return refuse(503, "Voice is not configured: set BAKBAK_API_KEY in the dashboard")
    if not isinstance(text, str) or not text.strip() or len(text) > MAX_TEXT or not is_lang(lang):
        return refuse(400, "Need lang, and text of up to 600 characters")
    return SpeechResponse(
        text=text, lang=lang, key=settings["BAKBAK_API_KEY"], voice_id=settings["BAKBAK_VOICE_ID"],
        caller=f"{key} {ip}", cors=cors, done=done,
    )


# Sends the audio as Bakbak makes it. FastAPI's StreamingResponse does not fit: it sends "200 OK" before the first
# piece of audio, so an error could not be reported, and it does not notice an interruption while waiting for that piece.
class SpeechResponse(Response):
    def __init__(self, *, text, lang, key, voice_id, caller, cors, done):
        super().__init__(headers={**cors, "Cache-Control": "no-store", "X-Accel-Buffering": "no"}, media_type="application/octet-stream")
        del self.headers["content-length"]  # not known yet
        self.speech = {"text": text, "lang": lang, "key": key, "voice_id": voice_id}
        self.caller, self.cors, self.done = caller, cors, done
        self.spoke = False  # whether Bakbak produced audio, so whether it is billed
        self.model = None  # the voice's model, which sets the price

    def on_voice(self, voice):
        self.model = voice.get("model")

    async def stream(self, send):
        async with aclosing(synthesize(**self.speech, on_voice=self.on_voice)) as audio:
            async for pcm in audio:
                if not self.spoke:
                    self.spoke = True
                    await send({"type": "http.response.start", "status": 200, "headers": self.raw_headers})
                await send({"type": "http.response.body", "body": pcm, "more_body": True})
        if not self.spoke:
            await send({"type": "http.response.start", "status": 200, "headers": self.raw_headers})
        await send({"type": "http.response.body", "body": b""})

    async def __call__(self, scope, receive, send):
        async def disconnected():
            while (await receive())["type"] != "http.disconnect":
                pass

        streaming = asyncio.create_task(asyncio.wait_for(self.stream(send), TIMEOUT_SECONDS))
        interrupted = asyncio.create_task(disconnected())
        try:
            await asyncio.wait([streaming, interrupted], return_when=asyncio.FIRST_COMPLETED)
            if not streaming.done():
                streaming.cancel()  # the user interrupted: stop generating
                await asyncio.wait([streaming])
                status, error = 499, "Interrupted"
            else:
                status, error = await self.result(streaming.exception(), scope, receive, send)
        finally:
            streaming.cancel()
            interrupted.cancel()
        cost = {"costInr": speech_inr(self.speech["text"], self.model)} if self.spoke else {}
        await self.done(status, error, **cost)
        if self.spoke:
            add_speech_cost(caller=self.caller, text=self.speech["text"], model=self.model)

    async def result(self, error, scope, receive, send):
        if error is None:
            return 200, None
        if not isinstance(error, VoiceError):
            traceback.print_exception(type(error), error, error.__traceback__)
        if self.spoke:
            return 502, str(error) or type(error).__name__  # audio already started: returning now cuts the stream, and the client sees that
        message = str(error) if isinstance(error, VoiceError) else "Speech failed"
        await JSONResponse({"error": message}, status_code=502, headers=self.cors)(scope, receive, send)
        return 502, message
