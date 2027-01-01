# Entry point: puts the parts together.
#   voice/      WebSocket /listen (speech to text) and POST /speak (text to speech), through Bakbak
#   core/       the agent: POST /act, settings from MongoDB, the database connection
#   logging/    request logs in MongoDB
#   dashboard/  /dashboard: login, logs, settings
from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.responses import HTMLResponse, PlainTextResponse

from app.core.act import router as act
from app.dashboard.routes import public as dashboard_files, router as dashboard
from app.voice.listen import router as listen
from app.voice.speak import router as speak

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(act)
app.include_router(speak)
app.include_router(listen)
app.include_router(dashboard_files)
app.include_router(dashboard)


# A page to check that the server is up. It does not touch MongoDB.
@app.get("/")
async def home():
    now = datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
    return HTMLResponse(f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rivkit server</title></head>
<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1rem">
<h1>Rivkit server is running</h1>
<p>Server time: {now}</p>
<p><a href="/dashboard">Open the dashboard</a></p>
</body></html>""", headers={"Cache-Control": "no-store"})


# The error itself is printed in the console.
@app.exception_handler(Exception)
async def server_error(request, error):
    return PlainTextResponse("Server error", status_code=500)
