# python -m app.core.seed: copy the service settings (SETTING_KEYS) from .env into MongoDB,
# replacing the stored values. Keys missing or empty in .env keep their stored value.
import asyncio
import os
import sys

from app.core.settings import SETTING_KEYS, get_settings, save_settings


async def seed():
    values = {key: os.environ[key] for key in SETTING_KEYS if os.environ.get(key, "").strip()}
    if not values:
        print("Nothing to seed: none of", ", ".join(SETTING_KEYS), "is set in .env.")
        sys.exit(1)
    await save_settings(values)
    s = await get_settings()
    key = s["OPENROUTER_API_KEY"]
    print(f"Seeded {', '.join(values)}.")
    print(f"Stored: model {s['JEV_MODEL']}, {len(s.client_keys)} client key(s), origins {', '.join(s.origins) or '(none)'}, "
          f"OpenRouter key {f'ends in …{key[-4:]}' if key else 'not set'}.")


if __name__ == "__main__":
    asyncio.run(seed())
