# python -m app: start the server. Add --reload to restart it when a file changes.
import os
import sys

import uvicorn

if __name__ == "__main__":
    port = int(os.environ.get("PORT") or 8765)
    print(f"Agent server on http://localhost:{port}/act, dashboard on http://localhost:{port}/dashboard")
    uvicorn.run(
        "app.main:app",
        host="",  # every address, IPv4 and IPv6
        port=port,
        reload="--reload" in sys.argv,
        log_level="warning",
        ws_max_size=64 * 1024,
    )
