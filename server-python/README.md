# Rivkit server in Python

The same server as [../server](../server), written with FastAPI. It has the same routes, the same dashboard and the
same MongoDB collections, so the React components work with either one.

## Start

Needs Python 3.10 or newer.

```bash
cd server-python
python -m venv .venv
.venv\Scripts\activate            # Mac and Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env              # set MONGODB_URI, DASHBOARD_USER and DASHBOARD_PASSWORD
python -m app
```

| Node | Python |
| --- | --- |
| `npm start` | `python -m app` |
| `npm run dev` | `python -m app --reload` |
| `npm run seed` | `python -m app.core.seed` |

Both servers use port 8765 by default. To run them at the same time, set another `PORT` in one `.env`.

## Files

| Python | Node | What |
| --- | --- | --- |
| `app/main.py`, `app/__main__.py` | `src/index.js` | Puts the parts together, starts the server |
| `app/core/act.py` | `src/core/act.js` | `POST /act` |
| `app/core/agent.py` | `src/core/agent.js` | Asks the AI for the next action and checks the answer |
| `app/core/settings.py`, `db.py`, `seed.py` | same names | Settings and the database connection |
| `app/core/web.py` | Express and `cors` | CORS, reading requests, the shared HTTP client |
| `app/core/language.py` | `Intl.DisplayNames` | `hi-IN` → `Hindi (India)` |
| `app/voice/listen.py`, `speak.py`, `bakbak.py` | same names | Speech to text and text to speech |
| `app/logging/logs.py`, `costs.py` | same names | Request logs and costs |
| `app/dashboard/` | `src/dashboard/` | Login, logs, settings |

The prompts are in `app/core/agent.py` and `server/src/core/agent.js`. Change both to keep the servers the same.
