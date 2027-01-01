# Service settings live in MongoDB (collection serviceSettings, one document with _id "default").
# They are edited from the dashboard. Cached briefly so each request does not hit the database.
import os
import time
from dataclasses import dataclass
from datetime import datetime, timezone

from pymongo.errors import DuplicateKeyError

from app.core.db import db

DEFAULTS = {
    "OPENROUTER_API_KEY": "",
    "JEV_MODEL": "typesafe/jev-router",
    "CLIENT_KEYS": "",
    "ALLOWED_ORIGINS": "",
    "BAKBAK_API_KEY": "",
    "BAKBAK_VOICE_ID": "",
}
SETTING_KEYS = list(DEFAULTS)
CACHE_SECONDS = 30
ID = "default"


@dataclass
class Settings:
    values: dict  # setting name -> stored text
    client_keys: set
    origins: list
    updated_at: datetime | None

    def __getitem__(self, name):
        return self.values[name]


_cache: Settings | None = None
_loaded_at = 0.0


def _collection():
    return db()[os.environ.get("MONGODB_SETTINGS_COLLECTION") or "serviceSettings"]


def _list(text):
    return [part.strip() for part in str(text or "").split(",") if part.strip()]


async def get_settings() -> Settings:
    global _cache, _loaded_at
    if _cache and time.monotonic() - _loaded_at < CACHE_SECONDS:
        return _cache
    doc = await _collection().find_one({"_id": ID})
    if not doc:
        # First run: start from any values still in .env, so moving to MongoDB loses nothing.
        doc = {"_id": ID, "updatedAt": datetime.now(timezone.utc)}
        for key in SETTING_KEYS:
            doc[key] = os.environ.get(key) or DEFAULTS[key]
        try:
            await _collection().insert_one(doc)
        except DuplicateKeyError:
            pass  # another instance was first
    values = {key: DEFAULTS[key] if doc.get(key) is None else doc[key] for key in SETTING_KEYS}
    _cache = Settings(values, set(_list(values["CLIENT_KEYS"])), _list(values["ALLOWED_ORIGINS"]), doc.get("updatedAt"))
    _loaded_at = time.monotonic()
    return _cache


# Drop the cache and read straight from MongoDB, so a change made elsewhere
# (another instance, or the database directly) takes effect on this one at once.
async def refresh_settings() -> Settings:
    global _cache
    _cache = None
    return await get_settings()


async def save_settings(values):
    global _cache
    update = {key: values[key].strip() for key in SETTING_KEYS if isinstance(values.get(key), str)}
    await _collection().update_one({"_id": ID}, {"$set": {"updatedAt": datetime.now(timezone.utc), **update}}, upsert=True)
    _cache = None
