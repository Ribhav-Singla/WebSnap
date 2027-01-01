# WebSocket /listen: the browser streams the microphone while the user speaks.
#   client -> {type:"start", key, lang}, then binary 16 kHz 16-bit mono PCM, then {type:"end"}
#   server -> {type:"partial", text} while speaking, then {type:"final", text} or {type:"error", error}
# Bakbak transcribes whole clips, so a partial is the clip so far, sent one at a time.
import asyncio
import json
import math
import time
import traceback

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.core.settings import get_settings
from app.core.web import client_ip, key_end
from app.logging.costs import listen_inr
from app.logging.logs import write_log
from app.voice.bakbak import VoiceError, is_lang, transcribe

SAMPLE_RATE = 16000
MAX_BYTES = SAMPLE_RATE * 2 * 35  # the client stops at 30 s
PARTIAL_EVERY_SECONDS = 1.5
MAX_CONNECTION_SECONDS = 90

router = APIRouter()


@router.websocket("/listen")
async def listen(ws: WebSocket):
    await ws.accept()
    await Listener(ws).run()


# One microphone click: one connection.
class Listener:
    def __init__(self, ws):
        self.ws = ws
        self.started = time.monotonic()
        self.log = {"origin": ws.headers.get("origin"), "ip": client_ip(ws), "operation": "LISTEN"}
        self.audio = bytearray()
        self.session = None  # what transcribe() needs, once the client is accepted
        self.partials = self.final = None  # tasks
        self.finished = False
        self.billed_seconds = self.requests = 0  # what Bakbak was sent: every partial sends the clip from the start again

    async def run(self):
        try:
            await asyncio.wait_for(self.receive(), MAX_CONNECTION_SECONDS)
        except asyncio.TimeoutError:
            await self.close()
        print("WS /listen  closed")
        if self.partials:
            self.partials.cancel()
        if self.finished:
            if self.final:
                await self.final  # let it write its log
            return
        self.finished = True
        if self.final:
            self.final.cancel()
        if self.requests:
            await self.record(499, "Cancelled, or nothing was said")  # no result, but Bakbak was still used

    async def receive(self):
        while True:
            message = await self.ws.receive()
            if message["type"] == "websocket.disconnect":
                return
            if self.finished:
                continue
            try:
                if message.get("bytes") is not None:
                    await self.on_audio(message["bytes"])
                else:
                    await self.on_text(message["text"])
            except Exception as error:
                await self.fail(error)

    async def on_audio(self, data):
        if len(self.audio) + len(data) > MAX_BYTES:
            raise VoiceError("Recording is too long", 413)
        self.audio += data

    async def on_text(self, text):
        try:
            message = json.loads(text)
        except ValueError:
            raise VoiceError("Invalid message", 400) from None
        kind = message.get("type") if isinstance(message, dict) else None
        if kind == "start" and not self.session:
            self.session = await self.open(message.get("key"), message.get("lang"))
            self.partials = asyncio.create_task(self.send_partials())
            print(f"WS /listen  connected successfully ({self.log['origin']}, {message['lang']})")
        elif kind == "end" and self.session and not self.final:
            self.final = asyncio.create_task(self.send_final())  # a task, so that a disconnect is still noticed

    async def open(self, key, lang):
        settings = await get_settings()
        self.log["clientKey"] = key_end(key)
        # Browsers do not apply CORS to WebSockets, so check the origin here.
        if "*" not in settings.origins and self.log["origin"] not in settings.origins:
            raise VoiceError("Origin not allowed", 403)
        if not isinstance(key, str) or key not in settings.client_keys:
            raise VoiceError("Invalid client key", 401)
        if not settings["BAKBAK_API_KEY"]:
            raise VoiceError("Voice is not configured: set BAKBAK_API_KEY in the dashboard", 503)
        if not is_lang(lang):
            raise VoiceError("Invalid lang", 400)
        return {"lang": lang, "key": settings["BAKBAK_API_KEY"], "sample_rate": SAMPLE_RATE}

    async def transcribe_clip(self):
        self.billed_seconds += math.ceil(len(self.audio) / (SAMPLE_RATE * 2))  # billed per second; counted when sent, so a failed request counts too
        self.requests += 1
        return await transcribe(**self.session, pcm=bytes(self.audio))

    async def send_partials(self):
        sent = 0
        while True:
            # Wait for the next multiple of 1.5 s since the connection opened.
            await asyncio.sleep(PARTIAL_EVERY_SECONDS - (time.monotonic() - self.started) % PARTIAL_EVERY_SECONDS)
            if self.final or self.finished:
                return
            if len(self.audio) == sent:
                continue
            sent = len(self.audio)
            try:
                text = await self.transcribe_clip()
            except Exception:
                continue  # only a preview: the final transcript reports errors
            if text and not self.finished:
                await self.send({"type": "partial", "text": text})

    async def send_final(self):
        try:
            text = await self.transcribe_clip() if self.audio else ""
            await self.finish(200, {"type": "final", "text": text})
        except Exception as error:
            await self.fail(error)

    async def send(self, message):
        try:
            await self.ws.send_text(json.dumps(message, ensure_ascii=False))
        except (RuntimeError, WebSocketDisconnect):
            pass  # the client is gone

    async def close(self):
        try:
            await self.ws.close()
        except (RuntimeError, WebSocketDisconnect):
            pass

    async def finish(self, status, message):
        if self.finished:
            return
        self.finished = True
        await self.send(message)
        await self.close()
        error = message.get("error")
        print(f"WS /listen  {f'failed: {error}' if error else 'transcribed'} ({self.elapsed_ms()} ms)")
        await self.record(status, error)

    async def fail(self, error):
        if isinstance(error, VoiceError):
            return await self.finish(error.status, {"type": "error", "error": str(error)})
        traceback.print_exception(type(error), error, error.__traceback__)
        await self.finish(500, {"type": "error", "error": "Server error"})

    async def record(self, status, error=None):
        entry = {**self.log, "status": status, "ms": self.elapsed_ms()}
        if self.requests:
            cost = listen_inr(self.billed_seconds)
            print(f"COST        Bakbak listening: ₹{cost:.4f} ({self.billed_seconds} s of audio in {self.requests} requests)")
            entry.update(costInr=cost, audioSeconds=self.billed_seconds, requests=self.requests)
        if error:
            entry["error"] = error
        await write_log(entry)

    def elapsed_ms(self):
        return round((time.monotonic() - self.started) * 1000)
