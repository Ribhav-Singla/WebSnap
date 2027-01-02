import { CodeBlock } from "../../components/CodeBlock";
import { API_KEY, SERVER_URL } from "../../lib/config";
import { pageMetadata } from "../../lib/site";

export const metadata = pageMetadata({
  path: "/docs",
  title: "Docs | rivkit",
  description: "Install rivkit, choose a widget or build your own with useAgent, and see every prop.",
});

const USAGE = `"use client"; // needed in the Next.js App Router

import { AgentBar } from "rivkit";

export function Assistant() {
  return (
    <AgentBar
      serverUrl="${SERVER_URL}"
      apiKey="${API_KEY}"
    />
  );
}`;

const VOICE = `"use client";

import { MicAgent } from "rivkit";

export function VoiceAssistant() {
  return (
    <MicAgent
      serverUrl="${SERVER_URL}"
      apiKey="${API_KEY}"
      lang="hi-IN" // speak Hindi, hear Hindi
    />
  );
}`;

const LANGUAGES = [
  ["en-IN", "English (India)"],
  ["en-US", "English (US)"],
  ["hi-IN", "Hindi"],
  ["as-IN", "Assamese"],
  ["bn-IN", "Bengali"],
  ["gu-IN", "Gujarati"],
  ["kn-IN", "Kannada"],
  ["ml-IN", "Malayalam"],
  ["mr-IN", "Marathi"],
  ["ne-NP", "Nepali"],
  ["ta-IN", "Tamil"],
  ["te-IN", "Telugu"],
];

const HOOK = `"use client";

import { useAgent } from "rivkit";

export function FillButton() {
  const { run, stop, running, status, steps, error } = useAgent({
    serverUrl: "${SERVER_URL}",
    apiKey: "${API_KEY}",
  });

  return (
    // data-agent-ignore hides your own controls from the agent
    <div data-agent-ignore="">
      <button onClick={() => (running ? stop() : run("Fill this form with test data"))}>
        {running ? "Stop" : "Fill with test data"}
      </button>
      <p>{error || status} ({steps.length} steps)</p>
    </div>
  );
}`;

const AVATAR = `"use client";

import { AvatarAgent } from "rivkit";

export function Helper() {
  return (
    <AvatarAgent
      serverUrl="${SERVER_URL}"
      apiKey="${API_KEY}"
      lang="en-IN"
      variant="bear"  // or "human"
      width={110}
      height={130}
    />
  );
}`;

const PROPS = [
  ["serverUrl", "All", "Address of your agent server, without /act."],
  ["apiKey", "All", "A client key your server accepts. Visitors can see it, so never use a secret key here."],
  ["maxSteps", "All", "Most steps in one run. Default 25."],
  ["placeholder", "AgentBar, SearchAgent", "Hint text in the input."],
  ["lang", "MicAgent, AvatarAgent", "Language you speak and it replies in, such as en-IN or hi-IN. Default en-US."],
  ["variant", "AvatarAgent", "The character: human or bear. Default human."],
  ["width, height", "AvatarAgent", "Size of the character: a number in pixels or any CSS length. Default 80 and 120. It never stretches."],
  ["className, style", "All", "Applied to the widget’s outer element."],
];

export default function Docs() {
  return (
    <main className="wrap docs">
      <div className="docs-intro">
        <h1>Add it to your app.</h1>
      </div>
      <section className="card" id="install">
        <h2><i>01</i>Install</h2>
        <p className="lead">
          You need React 18 or later and a running agent server. The server holds your AI provider key, so it never reaches the browser.
        </p>
        <div className="code-grid">
          <div>
            <CodeBlock label="Terminal" code="npm install rivkit" />
            <CodeBlock label="Assistant.jsx" code={USAGE} />
            <p className="muted">Swap <code>AgentBar</code> for <code>SearchAgent</code>, <code>MicAgent</code> or <code>AvatarAgent</code> to change the look.</p>
          </div>
          <div>
            <CodeBlock label="Your own interface, with useAgent" code={HOOK} />
          </div>
        </div>
      </section>

      <section className="card" id="props">
        <h2><i>02</i>Props</h2>
        <div className="table" tabIndex={0} role="region" aria-label="Props table">
          <table>
            <thead><tr><th>Prop</th><th>Widgets</th><th>What it does</th></tr></thead>
            <tbody>{PROPS.map(([name, widgets, text]) => <tr key={name}><td><code>{name}</code></td><td>{widgets}</td><td>{text}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="card" id="voice">
        <h2><i>03</i>Voice and languages</h2>
        <p className="lead">
          Set <code>lang</code> on <code>MicAgent</code> or <code>AvatarAgent</code> to the language your visitors speak. It listens and replies in that language. It can’t detect the language by itself.
        </p>
        <div className="code-grid">
          <div>
            <CodeBlock label="VoiceAssistant.jsx" code={VOICE} />
            <p className="muted">Your agent server needs a Bakbak key, and your site must use https (localhost also works).</p>
          </div>
          <div className="table" tabIndex={0} role="region" aria-label="Languages table">
            <table>
              <thead><tr><th>lang</th><th>Language</th></tr></thead>
              <tbody>{LANGUAGES.map(([code, name]) => <tr key={code}><td><code>{code}</code></td><td>{name}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="card" id="avatars">
        <h2><i>04</i>Avatars</h2>
        <p className="lead">
          <code>AvatarAgent</code> works like <code>MicAgent</code>, with a character in the bottom-right corner instead of a microphone button.
        </p>
        <div className="code-grid">
          <div>
            <CodeBlock label="Helper.jsx" code={AVATAR} />
          </div>
          <div>
            <ul className="notes">
              <li><strong>Click it and speak.</strong> When you stop talking it does the task, then tells you what it did.</li>
              <li><strong>Click it while it’s working to stop it.</strong> Click while it’s speaking to interrupt and say something new.</li>
              <li><strong>The glow shows what it’s doing.</strong> Red is listening, blue is working and green is speaking.</li>
              <li><strong>It needs the same setup as MicAgent.</strong> That means a Bakbak key on your agent server, and https or localhost.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="card" id="limits">
        <h2><i>05</i>Good to know</h2>
        <ul className="notes">
          <li><strong>Page content leaves the browser.</strong> Page text and field values go to your agent server and its AI provider. Password values are hidden. MicAgent and AvatarAgent also send recorded speech to a speech service.</li>
          <li><strong>Hide what it shouldn’t touch.</strong> Add <code>data-agent-ignore</code> to any element to leave it out.</li>
          <li><strong>A run ends on a full page load.</strong> Moving between pages without a reload is fine if the widget stays mounted, for example in your layout.</li>
          <li><strong>It can make mistakes.</strong> Keep a confirmation step before payments, deletions and anything else that’s hard to undo.</li>
        </ul>
      </section>
    </main>
  );
}
