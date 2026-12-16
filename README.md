# Rivkit

A React input bar that performs a goal on the page it is placed in. It reads the page as JSON, asks the server for the next action, performs it, and repeats.

```text
client (AgentBar) → POST server/act {state, goal, history} → System One (yes/no scores only)
                  ← one action (CLICK / TYPE_TEXT / SELECT / SCROLL_TO / PRESS_ENTER / SCROLL / WAIT / DONE / BLOCKED)
```

### How the server decides

System One never writes text. It only answers yes/no questions with a 0..1 score. Each step, the server:

1. lists what could be done on the page: click each button or link, scroll to each section heading, press Enter in a filled field, tick a box, choose a dropdown option, and fill each text field with a value **taken from the goal** (quoted text, emails, numbers, the words after "search for" / "as" / "named", each comma-separated part);
2. asks System One about every candidate in one round (requests run in parallel). Field values are scored against the goal alone ("Should the field Email be filled with asha@example.com?"); clicks are scored against the page, the steps so far and every other possible click ("Is A3 the single best next action?" and "Is it about what the request asks?");
3. sets the fields the goal names, top to bottom; then finishes (DONE) if the best step was already taken or System One says the goal is met; otherwise takes the best click; otherwise scrolls down once, then gives up (BLOCKED).

The same action is never taken twice in a run. Because nothing is generated, the agent cannot invent values: anything typed must appear in the goal.

| Folder | What |
| --- | --- |
| [server/](server/) | Node service. Checks the client key and origin, asks System One, returns one action. |
| [client/](client/) | The React package: `<AgentBar serverUrl apiKey />`. |
| [example/](example/) | Vite app with a sign-up form to test against. |
| [extension/](extension/) | Chrome / Edge extension: the agent on any website, no code needed. |

## Run

```bash
cd server && cp .env.example .env   # set MONGODB_URI, SYSTEMONE_URL, CLIENT_KEYS
npm install && npm start

cd client && npm install && npm run build

cd example && npm install && npm run dev   # http://localhost:5173
```

Try: `Sign up as Asha, asha@example.com, plan Pro, accept the terms and submit`.

The example installs `rivkit` from npm. To try local changes to `client/src` before publishing, run `npm run build` in `client/`, then `npm install ../client` in `example/`.

## Use in another app

```bash
npm install rivkit
```

```jsx
import { AgentBar } from "rivkit";

<AgentBar serverUrl="https://web-snap-agent.vercel.app" apiKey="pk_..." />
```

### Hosted server

A server is deployed at **https://web-snap-agent.vercel.app**. Pass it as `serverUrl` without `/act` (the client adds it).

- Dashboard: https://web-snap-agent.vercel.app/dashboard: set the System One URL, model and client keys.
- `apiKey` is optional for now: the server does not check it (`REQUIRE_CLIENT_KEY = false` in `server/src/core/act.js`; set it to `true` to require one of `CLIENT_KEYS` again). Any origin may call the server (CORS allows all).

To run your own server instead, add your key to `CLIENT_KEYS` in `server/.env`, and use its URL (e.g. `http://localhost:8765`).

`AgentBar` props: `serverUrl`, `apiKey`, `maxSteps` (default 25), `placeholder`, `className`, `style`.

### Variants

Every variant takes `serverUrl`, `apiKey`, `maxSteps`, `className` and `style`. Pick the one that fits your app:

| Component | What it looks like |
| --- | --- |
| `AgentBar` | Input with Run/Stop and a step-by-step log under it. |
| `MicAgent` | Mic button fixed at the bottom right. Click and speak: the button pulses and your words float above it. When you stop talking the goal is sent. The text disappears 3 s after the run ends. Click again during a run to stop. Extra prop: `lang` (default `en-US`). Needs the Web Speech API (Chrome, Edge, Safari). |
| `SearchAgent` | Rectangular search bar. Type a goal and press Enter. The text stays while the agent works and disappears 3 s after the run ends. Esc or × stops a run. Extra prop: `placeholder`. |
| `DynamicIsland` | Black pill at the top centre, like the iPhone's Dynamic Island. Always listening: say "open the pricing section" and it runs. It widens to show what you are saying, grows to show each step, shows the result for 3 s, then shrinks back. Say "stop" or tap it to cancel a run; tap when idle to turn the mic off/on. Extra props: `lang` (default `en-US`), `wakeWord` (e.g. `"hey site"`: only sentences starting with it are run), `autoStart` (default `true`), `top` (px from the top, default 12). Needs the Web Speech API and microphone permission. |

```jsx
import { MicAgent, SearchAgent, DynamicIsland } from "rivkit";

<DynamicIsland serverUrl="https://web-snap-agent.vercel.app" apiKey="pk_..." wakeWord="hey site" />
<MicAgent serverUrl="https://web-snap-agent.vercel.app" apiKey="pk_..." />
<SearchAgent serverUrl="https://web-snap-agent.vercel.app" apiKey="pk_..." />
```

**Adding a variant:** create `client/src/variants/YourVariant.jsx`, build it on `useAgent` (and `useClearAfterRun` if the text should clear after a run), put `data-agent-ignore` on its root so the agent does not read it, and export it from `client/src/index.js`.

### Exports

| Export | What it is | Use it when |
| --- | --- | --- |
| `AgentBar`, `MicAgent`, `SearchAgent`, `DynamicIsland` | Ready-made UI components. | You want a drop-in agent UI. |
| `useAgent` | React hook with all the run state and no UI. | You want your own design in React. |
| `runAgent` | The raw loop (read page → ask server → perform action → repeat). Plain JS, no React. | You use Vue, Svelte or vanilla JS, or want to drive the agent from code. |

```text
runAgent   ← engine, no React
useAgent   ← React state around runAgent, no UI
AgentBar / MicAgent / SearchAgent / DynamicIsland   ← UI built on useAgent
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

## Browser extension

`extension/` puts the agent on any website, for people who do not own the site. It uses the same UI as the React package (built straight from `client/src`).

```bash
cd extension && npm install && npm run build   # -> extension/build/
```

Load it: open `chrome://extensions` (or `edge://extensions`), turn on **Developer mode**, click **Load unpacked**, pick `extension/build/`. The settings page opens on install.

Use it: on any page click the Rivkit toolbar button or press `Alt+Shift+K` (again to hide). Allow the microphone and speak, or switch to the typed bar in the settings.

- Settings (stored in `chrome.storage.sync`): server URL (default the hosted server), optional API key, interface (`island` voice pill or `bar` typed input), wake word, speech language, max steps. **Test server** checks the server answers.
- Permissions: `activeTab`, `scripting`, `storage` only. The extension touches a tab only after the user turns it on there, so there is no "read all your data on all websites" warning, and the mic is asked for per site.
- Requests to the agent server go through the background worker, so a page's CSP cannot block them; it only sends to the configured server.
- A full page reload turns it off on that tab. Pages like `chrome://` and the Web Store cannot be scripted (the button shows a red `!`).
- Publish for everyone: `npm run zip` makes `extension/rivkit-extension.zip`; upload it to the Chrome Web Store developer dashboard (one-time $5 fee) and Edge Add-ons (free). Bump `version` in `extension/static/manifest.json` for every upload. The stores ask for a privacy policy, because page content and the request are sent to the server.
- Firefox is not supported yet: it has no Web Speech recognition, and its MV3 needs `background.scripts` instead of a service worker.

## Server config (`server/.env`)

| Variable | What |
| --- | --- |
| `SYSTEMONE_URL` | The System One API that scores every decision. Default `https://ribhavsingla4-jevspace.hf.space/api/systemone`. |
| `SYSTEMONE_MODEL` | Default `jevos-v5`. |
| `SYSTEMONE_API_KEY` | Only if the System One API needs one. |
| `CLIENT_KEYS` | Comma-separated keys the component may send as `apiKey`. Make up your own. |
| `PORT` | Default `8765`. |

These are copied into MongoDB on the first run (or with `npm run seed`) and edited in the dashboard after that. Saving the dashboard settings also deletes the old OpenRouter settings (`OPENROUTER_API_KEY`, `JEV_MODEL`, `SYSTEMONE_PROVIDER`, `SYSTEMONE_OPENROUTER_MODEL`) and `ALLOWED_ORIGINS` from MongoDB.

## Client structure

```text
client/src/
├─ index.js              exports AgentBar, MicAgent, SearchAgent, DynamicIsland, useAgent, runAgent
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
│  ├─ DynamicIsland.jsx  top-centre pill, always listening
│  └─ useClearAfterRun.js  clears the text 3 s after a run ends
└─ core/                 no React
   ├─ runAgent.js        loop: read page → ask server → perform → repeat
   ├─ snapshot.js        reads the page and its section headings (skips [data-agent-ignore])
   └─ perform.js         clicks, types, selects, presses Enter, scrolls, scrolls to a section
```

Where to extend:

- **New variant** (floating button, sidebar): a new file in `variants/` built on `useAgent`, exported from `index.js`. Reuse `StepList` / `StatusBadge` if useful.
- **Theming**: change `colors` in `styles.js`.

## Limits

- Only works in single-page apps. A full page reload ends the run.
- Clicks and typing are script events, so some widgets may ignore them.
- The server has no rate limiting yet.
- Values to type must be in the goal: the agent cannot make up data (e.g. "fill with test data" will not work).
- System One rates generic links (like "Home") as related to almost any request, so a request the page cannot serve may click one before stopping, instead of answering BLOCKED.
