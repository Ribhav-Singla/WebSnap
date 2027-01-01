# Bakbak (https://docs.litwizlabs.com): speech to text and text to speech. Only the server has the key.
import asyncio
import base64
import json
import re
import struct
import time
from contextlib import asynccontextmanager

import httpx

from app.core.web import http

BASE = "https://hub.getraya.app"

# The languages /listen and /speak accept, e.g. "hi" or "hi-IN".
LANG = re.compile(r"[a-z]{2,3}(-[a-z]{2,4})?", re.I | re.A)


class VoiceError(Exception):
    def __init__(self, message, status=502):
        super().__init__(message)
        self.status = status


def is_lang(lang):
    return isinstance(lang, str) and LANG.fullmatch(lang) is not None


def _base_lang(lang):
    return lang.lower().split("-")[0]


# Opens the response without reading its body, so audio can be passed on as it arrives.
@asynccontextmanager
async def _call(method, path, key, **options):
    request = http().build_request(method, BASE + path, headers={"X-API-Key": key}, timeout=None, **options)
    try:
        response = await http().send(request, stream=True)
    except httpx.HTTPError as error:
        raise VoiceError(f"Could not reach Bakbak: {error or type(error).__name__}") from error
    try:
        if not response.is_success:
            await response.aread()
            raise VoiceError(f"Bakbak returned HTTP {response.status_code}: {response.text[:300]}")
        yield response
    finally:
        await response.aclose()


async def _call_json(method, path, key, seconds, **options):
    async def run():
        async with _call(method, path, key, **options) as response:
            return json.loads(await response.aread())

    try:
        return await asyncio.wait_for(run(), seconds)
    except asyncio.TimeoutError:
        raise VoiceError(f"Could not reach Bakbak: no answer in {seconds} seconds") from None


# Wraps 16-bit mono PCM in a WAV header.
def _wav(pcm, sample_rate):
    return struct.pack(
        "<4sI8sIHHIIHH4sI",
        b"RIFF", 36 + len(pcm), b"WAVEfmt ", 16, 1, 1, sample_rate, sample_rate * 2, 2, 16, b"data", len(pcm),
    ) + pcm


async def transcribe(*, pcm, sample_rate, lang, key):
    result = await _call_json(
        "POST", "/transcribe", key, 30,
        files={"file": ("speech.wav", _wav(pcm, sample_rate), "audio/wav")}, data={"language": _base_lang(lang)},
    )
    if result.get("status") != "success":
        raise VoiceError("Bakbak could not transcribe the audio.")
    return (result.get("transcript") or "").strip()


# The voice list rarely changes, so keep it for an hour.
_voices, _voices_key, _voices_at = None, None, 0.0


async def _list_voices(key):
    global _voices, _voices_key, _voices_at
    if _voices is None or _voices_key != key or time.monotonic() - _voices_at > 3600:
        _voices = (await _call_json("GET", "/v1/voices", key, 10)).get("voices") or []
        _voices_key = key
        _voices_at = time.monotonic()
    return _voices


# The preferred voice if it speaks the language, else the first that does: en-US -> en-us, en, then any en-*.
async def _pick_voice(lang, key, preferred):
    wanted, base = lang.lower(), _base_lang(lang)
    speaks = [v for v in await _list_voices(key) if _base_lang(v["language"]) == base]
    if not speaks:
        raise VoiceError(f"Bakbak has no voice for {lang}.")
    for matches in (lambda v: v["id"] == preferred, lambda v: v["language"] == wanted, lambda v: v["language"] == base):
        for voice in speaks:
            if matches(voice):
                return voice
    return speaks[0]


# Yields 16-bit 24 kHz mono PCM as Bakbak generates it. on_voice(voice) gets the chosen voice: its model sets the price.
async def speak(*, text, lang, key, voice_id, on_voice):
    voice = await _pick_voice(lang, key, voice_id)
    on_voice(voice)
    body = {
        "text": text, "voice_id": voice["id"], "model": voice.get("model"), "language": voice["language"],
        "output_format": {"container": "raw", "encoding": "pcm_s16le", "sample_rate": 24000},
    }
    async with _call("POST", "/v1/text-to-speech/stream", key, json=body) as response:
        pending = b""
        async for data in response.aiter_bytes():
            *lines, pending = (pending + data).split(b"\n")
            for line in lines:
                if not line.startswith(b"data:"):
                    continue
                event = json.loads(line[5:])
                if event.get("type") == "chunk":
                    yield base64.b64decode(event["data"])
                elif event.get("type") == "done":
                    return
                else:
                    raise VoiceError(f"Bakbak stream error: {line[5:].decode().strip()[:300]}")
    raise VoiceError("Bakbak ended the audio early.")
