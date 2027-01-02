<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img src="assets/logo-light.svg" alt="Rivkit" width="320">
  </picture>
</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/rivkit"><img src="https://img.shields.io/npm/v/rivkit?color=b5512a&label=npm" alt="npm version"></a>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-18%2B-1f1e1c?logo=react" alt="React 18+"></a>
  <a href="https://rivkit-agent.vercel.app"><img src="https://img.shields.io/badge/demo-live-2f7044" alt="Live demo"></a>
</p>

<p align="center"><strong>An AI agent for your React app. Tell the page what you want done.</strong></p>

<p align="center">
  <a href="https://rivkit-agent.vercel.app"><img src="assets/demo.gif" alt="A request to sign up is typed, then the agent fills in the form and submits it" width="480"></a>
</p>

<p align="center">
  <a href="https://rivkit-agent.vercel.app">Live demo</a> ·
  <a href="https://rivkit-agent.vercel.app/docs">Docs</a> ·
  <a href="https://www.npmjs.com/package/rivkit">npm</a>
</p>

Rivkit is a React component that clicks, types and fills in forms on your page from a plain-language request. Your users type or say what they want. The agent reads the page, asks your server for the next action, performs it, and repeats until the request is done or it gets stuck.

## Quick start

```bash
npm install rivkit
```

```jsx
import { AgentBar } from "rivkit";

<AgentBar serverUrl="https://web-snap-agent.vercel.app" apiKey="pk_dev_change_me" />
```

Then ask for something on the page: `Sign up as Asha, asha@example.com, plan Pro, accept the terms and submit`.

The server only answers known keys and sites: `apiKey` must be one of its `CLIENT_KEYS`, and your app's origin (e.g. `http://localhost:3000`) must be in its `ALLOWED_ORIGINS`. Both are set in the server's dashboard. To use your own server, see [Run it yourself](#run-it-yourself).

## How it works

```text
client (AgentBar) → POST server/act {state, goal, history} → OpenRouter
                  ← one action (CLICK / TYPE_TEXT / SELECT / SCROLL / WAIT / DONE / BLOCKED)
```

1. **It reads the page.** The widget lists the buttons, links and fields on the page, along with its text.
2. **It picks one action.** The server asks an AI model what to do next and checks that it is possible on this page.
3. **It acts, then looks again.** The widget performs the action and re-reads the page.

The OpenRouter key stays on the server and never reaches the browser.

## Components

Every component takes `serverUrl`, `apiKey`, `maxSteps` (default 25), `className` and `style`. Pick the one that fits your app:

| Component | What it looks like |
| --- | --- |
| `AgentBar` | Input with Run/Stop and a step-by-step log under it. Extra prop: `placeholder`. |
| `MicAgent` | Mic button fixed at the bottom right. Click and speak: the button pulses and your words float above it. When you stop talking the actions are performed, then it says what it did and asks an open question. The mic stays off until you click again. Click during a run to stop, or while it speaks to interrupt. Extra prop: `lang` (default `en-US`), the language you speak and it replies in, e.g. `hi-IN`. Needs `BAKBAK_API_KEY` on the server, and https or localhost. |
| `AvatarAgent` | `MicAgent` with a small character instead of the mic button; same server needs and `lang` prop. Extra props: `variant` (`human`, the default, or `bear`), `width` and `height` (default `80` and `120`, a number in px or any CSS length). |
| `SearchAgent` | Rectangular search bar. Type a goal and press Enter. The text stays while the agent works and disappears 3 s after the run ends. Esc or × stops a run. Extra prop: `placeholder`. |

```jsx
import { MicAgent, SearchAgent } from "rivkit";

<MicAgent serverUrl="https://web-snap-agent.vercel.app" apiKey="pk_dev_change_me" lang="hi-IN" />
<SearchAgent serverUrl="https://web-snap-agent.vercel.app" apiKey="pk_dev_change_me" />
```

**Voice languages** (`MicAgent` and `AvatarAgent`): set `lang` to the language your users speak. It listens and replies in that language, and cannot detect it by itself. Supported: `en-IN` English (India), `en-US` English (US), `hi-IN` Hindi, `as-IN` Assamese, `bn-IN` Bengali, `gu-IN` Gujarati, `kn-IN` Kannada, `ml-IN` Malayalam, `mr-IN` Marathi, `ne-NP` Nepali, `ta-IN` Tamil, `te-IN` Telugu.

## Build your own UI

| Export | What it is | Use it when |
| --- | --- | --- |
| `AgentBar`, `MicAgent`, `AvatarAgent`, `SearchAgent` | Ready-made UI components. | You want a drop-in agent UI. |
| `useAgent` | React hook with all the run state and no UI. | You want your own design in React. |
| `runAgent` | The raw loop (read page → ask server → perform action → repeat). Plain JS, no React. | You use Vue, Svelte or vanilla JS, or want to drive the agent from code. |

```text
runAgent   ← engine, no React
useAgent   ← React state around runAgent, no UI
AgentBar / MicAgent / AvatarAgent / SearchAgent   ← UI built on useAgent
```

**`useAgent`**, to build your own UI:

```jsx
import { useAgent } from "rivkit";

const { status, steps, error, running, run, stop } = useAgent({ serverUrl, apiKey, maxSteps });

<button onClick={() => run("Sign up as Asha, asha@example.com")}>Do it</button>
{running && <button onClick={stop}>Stop</button>}
```

- `run(goal)` starts a run; `stop()` cancels it.
- `status`: `idle`, `running`, `done`, `blocked`, `stopped`, `error` or `stopped after N steps`.
- `steps`: the actions taken so far (`n`, `operation`, `target`, `text`, `reason`, `result`).
- `error`: the message when `status` is `error`.
- `running`: `true` while a run is in progress.

Put `data-agent-ignore` on your UI's root so the agent does not read it.

**`runAgent`**, without React:

```js
import { runAgent } from "rivkit";

const controller = new AbortController();
const result = await runAgent({
  goal: "Fill the form with name Asha and submit",
  serverUrl, apiKey,
  maxSteps: 25,                       // optional
  signal: controller.signal,          // optional, controller.abort() stops it
  onStep: (step) => console.log(step) // optional, called after every step
});
// result: "done", "blocked", "stopped" or "stopped after N steps". Throws on server or network errors.
```

## Run it yourself

| Folder | What |
| --- | --- |
| [client/](client/) | The React package, published as `rivkit`. |
| [server/](server/) | Node server: returns one action per request, handles speech, and has a dashboard for settings and logs. |
| [server-python/](server-python/) | The same server in Python (FastAPI). Use either one. |
| [example/](example/) | Next.js demo site and docs. |

**Server** (Node 20.6 or newer, and a MongoDB database):

```bash
cd server
cp .env.example .env   # set MONGODB_URI, DASHBOARD_USER and DASHBOARD_PASSWORD
npm install
npm start              # http://localhost:8765
```

Open http://localhost:8765/dashboard and set the OpenRouter key, client keys and allowed origins. Then pass `http://localhost:8765` as `serverUrl`, without `/act` (the client adds it).

**Example site:**

```bash
cd example
npm install
npm run dev            # http://localhost:3000
```

It uses the hosted server unless you set `NEXT_PUBLIC_AGENT_SERVER_URL` and `NEXT_PUBLIC_AGENT_API_KEY` (see [example/.env.example](example/.env.example)).

The example installs `rivkit` from npm. To try local changes to `client/src`, run `npm install && npm run build` in `client/`, then `npm install ../client` in `example/`.

### Server settings

Set these in `server/.env`:

| Variable | What |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string. Settings and request logs are stored there. |
| `DASHBOARD_USER`, `DASHBOARD_PASSWORD` | Dashboard login. Change both. |
| `PORT` | Default `8765`. |

Set these in the dashboard. Values in `.env` are only copied to MongoDB on the very first run, or when you run `npm run seed`.

| Setting | What |
| --- | --- |
| `OPENROUTER_API_KEY` | The OpenRouter key. Only the server has it. |
| `JEV_MODEL` | Any OpenRouter model id. Default `typesafe/jev-router`. |
| `CLIENT_KEYS` | Comma-separated keys the component may send as `apiKey`. Make up your own. |
| `ALLOWED_ORIGINS` | Comma-separated sites allowed to call the server. |
| `BAKBAK_API_KEY` | [Bakbak](https://docs.litwizlabs.com) key for `MicAgent` and `AvatarAgent` speech. |
| `BAKBAK_VOICE_ID` | Optional voice, used when it speaks the user's language. Default: the first voice Bakbak lists for that language. |

### Voice

```text
mic → WebSocket /listen (16 kHz PCM while you talk) → Bakbak → transcript
    → the usual /act loop; its last action carries "say"
    → POST /speak → Bakbak → streamed audio
```

Bakbak transcribes whole clips, so the words shown while you talk come from re-sending the clip so far every 1.5 s. Set `PARTIAL_EVERY_MS` in `server/src/voice/listen.js` higher to make fewer calls.

## Client structure

```text
client/src/
├─ index.js              exports AgentBar, MicAgent, AvatarAgent, SearchAgent, useAgent, runAgent
├─ useAgent.js           run state (status, steps, error, run, stop), no UI
├─ styles.js             colours and style objects shared by all components
├─ components/
│  ├─ AgentBar.jsx       the bar: puts the pieces below together
│  ├─ GoalInput.jsx      text box + Run / Stop
│  ├─ StatusBadge.jsx    status pill
│  └─ StepList.jsx       numbered steps
├─ variants/             one file per UI variant
│  ├─ MicAgent.jsx       bottom-right mic, speech → goal
│  ├─ AvatarAgent.jsx    MicAgent with a character instead of the button
│  ├─ SearchAgent.jsx    rectangular search bar
│  └─ useClearAfterRun.js  clears the text 3 s after a run ends
├─ voice/                no React: used by MicAgent and AvatarAgent
│  ├─ listen.js          microphone → server, ends on silence
│  ├─ speak.js           plays the spoken reply
│  └─ phrases.js         fallback replies in English and Hindi
└─ core/                 no React
   ├─ runAgent.js        loop: read page → ask server → perform → repeat
   ├─ snapshot.js        reads the page (skips [data-agent-ignore])
   └─ perform.js         clicks, types, selects, scrolls
```

**Adding a variant:** create `client/src/variants/YourVariant.jsx`, build it on `useAgent` (and `useClearAfterRun` if the text should clear after a run), put `data-agent-ignore` on its root so the agent does not read it, and export it from `client/src/index.js`.

**Theming:** change `colors` in `client/src/styles.js`.

## Limits

- Only works in single-page apps. A full page reload ends the run.
- Clicks and typing are script events, so some widgets may ignore them.
- The server has no rate limiting yet.
