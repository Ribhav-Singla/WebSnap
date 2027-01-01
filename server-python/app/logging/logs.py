# Request logs in MongoDB (collection requestLogs). A failed write never fails the request.
import os
import re
import sys
from datetime import datetime, timezone

from app.core.db import db


def _collection():
    return db()[os.environ.get("MONGODB_LOGS_COLLECTION") or "requestLogs"]


async def write_log(entry):
    try:
        await _collection().insert_one({"at": datetime.now(timezone.utc), **entry})
    except Exception as error:
        print("Could not write log:", error, file=sys.stderr)


async def read_logs(*, status="", q="", limit=200):
    query = {}
    if status:
        try:
            query["status"] = int(status)
        except ValueError:
            return []  # not a status code, so nothing matches
    if q:
        query["goal"] = {"$regex": re.sub(r"[.*+?^${}()|\[\]\\]", r"\\\g<0>", q), "$options": "i"}
    return await _collection().find(query).sort("at", -1).limit(limit).to_list()
