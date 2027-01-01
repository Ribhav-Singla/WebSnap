# One MongoDB connection, reused by every request (also across warm serverless invocations).
import os

from pymongo import AsyncMongoClient

_client = None


def db():
    global _client
    uri = os.environ.get("MONGODB_URI")
    if not uri:
        raise RuntimeError("Set MONGODB_URI in server-python/.env (see .env.example).")
    if _client is None:
        # It connects on first use, and reconnects by itself after a failure.
        _client = AsyncMongoClient(uri, serverSelectionTimeoutMS=5000, tz_aware=True)
    name = os.environ.get("MONGODB_DB")
    return _client[name] if name else _client.get_default_database("test")  # default: the database named in the URI
