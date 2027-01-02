# Rivkit

A React input bar that performs a goal on the page it is placed in. It reads the page as JSON, asks the server for the next action, performs it, and repeats.

```text
client (AgentBar) → POST server/act {state, goal, history} → OpenRouter
                  ← one action (CLICK / TYPE_TEXT / SELECT / SCROLL / WAIT / DONE / BLOCKED)
```

| Folder | What |
| --- | --- |
| [server/](server/) | Node service. Holds the OpenRouter key, checks the client key and origin, returns one action. |
| [client/](client/) | The React package: `<AgentBar serverUrl apiKey />`. |
| [example/](example/) | Next.js demo site: try each widget on a small demo app, plus install docs. |

## Run

```bash
cd server && cp .env.example .env   # set OPENROUTER_API_KEY, CLIENT_KEYS, ALLOWED_ORIGINS
npm install && npm start

cd client && npm install && npm run build

cd example && npm install && npm run dev   # http://localhost:3000
```

Try: `Sign up as Asha, asha@example.com, plan Pro, accept the terms and submit`.

The example installs `rivkit` from npm. To try local changes to `client/src` before publishing, run `npm run build` in `client/`, then `npm install ../client` in `example/`.

## Use in another app

```bash
npm install rivkit
```

```jsx
import { AgentBar } from "rivkit";

<AgentBar serverUrl="https://web-snap-agent.vercel.app" apiKey="pk_dev_change_me" />
```

### Hosted server

A server is deployed at **https://web-snap-agent.vercel.app**. Pass it as `serverUrl` without `/act` (the client adds it).

- Dashboard: https://web-snap-agent.vercel.app/dashboard: set the OpenRouter key, model, client keys and allowed origins.
- `apiKey` must be one of the server's `CLIENT_KEYS`, and your app's origin (e.g. `http://localhost:3000`) must be in `ALLOWED_ORIGINS`.

To run your own server instead, add the app's origin to `ALLOWED_ORIGINS` and its key to `CLIENT_KEYS` in `server/.env`, and use its URL (e.g. `http://localhost:8765`).

`AgentBar` props: `serverUrl`, `apiKey`, `maxSteps` (default 25), `placeholder`, `className`, `style`.

### Variants

Every variant takes `serverUrl`, `apiKey`, `maxSteps`, `className` and `style`. Pick the one that fits your app:

| Component | What it looks like |
| --- | --- |
| `AgentBar` | Input with Run/Stop and a step-by-step log under it. |
| `MicAgent` | Mic button fixed at the bottom right. Click and speak: the button pulses and your words float above it. When you stop talking the actions are performed, then it says what it did and asks an open question. The mic stays off until you click again. Click during a run to stop, or while it speaks to interrupt. Extra prop: `lang` (default `en-US`), the language you speak and it replies in, e.g. `hi-IN`. Needs `BAKBAK_API_KEY` on the server, and https or localhost. |
| `AvatarAgent` | `MicAgent` with a small character instead of the mic button; same server needs and `lang` prop. Extra props: `variant` (`human`, the default, or `bear`), `width` and `height` (default `80` and `120`, a number in px or any CSS length). |
| `SearchAgent` | Rectangular search bar. Type a goal and press Enter. The text stays while the agent works and disappears 3 s after the run ends. Esc or × stops a run. Extra prop: `placeholder`. |

```jsx
import { MicAgent, SearchAgent } from "rivkit";

<MicAgent serverUrl="https://web-snap-agent.vercel.app" apiKey="pk_dev_change_me" lang="hi-IN" />
<SearchAgent serverUrl="https://web-snap-agent.vercel.app" apiKey="pk_dev_change_me" />
```

**MicAgent languages:** set `lang` to the language your users speak. It listens and replies in that language, and cannot detect it by itself. Supported: `en-IN` English (India), `en-US` English (US), `hi-IN` Hindi, `as-IN` Assamese, `bn-IN` Bengali, `gu-IN` Gujarati, `kn-IN` Kannada, `ml-IN` Malayalam, `mr-IN` Marathi, `ne-NP` Nepali, `ta-IN` Tamil, `te-IN` Telugu.

**Adding a variant:** create `client/src/variants/YourVariant.jsx`, build it on `useAgent` (and `useClearAfterRun` if the text should clear after a run), put `data-agent-ignore` on its root so the agent does not read it, and export it from `client/src/index.js`.

### Exports

| Export | What it is | Use it when |
| --- | --- | --- |
| `AgentBar`, `MicAgent`, `SearchAgent` | Ready-made UI components. | You want a drop-in agent UI. |
| `useAgent` | React hook with all the run state and no UI. | You want your own design in React. |
| `runAgent` | The raw loop (read page → ask server → perform action → repeat). Plain JS, no React. | You use Vue, Svelte or vanilla JS, or want to drive the agent from code. |

```text
runAgent   ← engine, no React
useAgent   ← React state around runAgent, no UI
AgentBar / MicAgent / SearchAgent   ← UI built on useAgent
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

## Server config (`server/.env`)

| Variable | What |
| --- | --- |
| `OPENROUTER_API_KEY` | The OpenRouter key. Only the server has it. |
| `JEV_MODEL` | Any OpenRouter model id. Default `typesafe/jev-router`. |
| `CLIENT_KEYS` | Comma-separated keys the component may send as `apiKey`. Make up your own. |
| `ALLOWED_ORIGINS` | Comma-separated sites allowed to call the server. |
| `PORT` | Default `8765`. |
| `BAKBAK_API_KEY` | [Bakbak](https://docs.litwizlabs.com) key for `MicAgent` speech. Set it in the dashboard. |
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
├─ index.js              exports AgentBar, MicAgent, SearchAgent, useAgent, runAgent
├─ useAgent.js           run state (status, steps, error, run, stop), no UI
├─ styles.js             colours and style objects shared by all components
├─ components/
│  ├─ AgentBar.jsx       the bar: puts the pieces below together
│  ├─ GoalInput.jsx      text box + Run / Stop
│  ├─ StatusBadge.jsx    status pill
│  └─ StepList.jsx       numbered steps
├─ variants/             one file per UI variant
│  ├─ MicAgent.jsx       bottom-right mic, speech → goal
│  ├─ SearchAgent.jsx    rectangular search bar
│  └─ useClearAfterRun.js  clears the text 3 s after a run ends
├─ voice/                no React: used by MicAgent
│  ├─ listen.js          microphone → server, ends on silence
│  ├─ speak.js           plays the spoken reply
│  └─ phrases.js         fallback replies in English and Hindi
└─ core/                 no React
   ├─ runAgent.js        loop: read page → ask server → perform → repeat
   ├─ snapshot.js        reads the page (skips [data-agent-ignore])
   └─ perform.js         clicks, types, selects, scrolls
```

Where to extend:

- **New variant** (floating button, sidebar): a new file in `variants/` built on `useAgent`, exported from `index.js`. Reuse `StepList` / `StatusBadge` if useful.
- **Theming**: change `colors` in `styles.js`.

## Limits

- Only works in single-page apps. A full page reload ends the run.
- Clicks and typing are script events, so some widgets may ignore them.
- The server has no rate limiting yet.
