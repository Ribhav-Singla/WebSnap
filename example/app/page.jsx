import Link from "next/link";
import { CopyCommand } from "../components/CopyCommand";
import { HeroDemo } from "../components/HeroDemo";
import { Playground } from "../components/Playground";
import { SITE_NAME, SITE_URL, pageMetadata } from "../lib/site";

const description = "A React component that clicks, types and fills in forms on your page from a plain-language request. Try it live.";

export const metadata = pageMetadata({ title: "rivkit: an AI agent for your React app", description, path: "/" });

// Structured data: tells search engines what the site and the package are.
const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", name: SITE_NAME, url: SITE_URL, description },
    { "@type": "SoftwareSourceCode", name: SITE_NAME, description, url: SITE_URL, programmingLanguage: "JavaScript", runtimePlatform: "React", sameAs: "https://www.npmjs.com/package/rivkit" },
  ],
}).replace(/</g, "\\u003c");

export default function Page() {
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      <section className="wrap hero" data-agent-ignore="">
        <div className="hero-copy">
          <h1>Tell the page what you want done.</h1>
          <p>
            Your users type or say a request, and the agent clicks, types and picks options on the page for them.
            Add it to any React app with one component.
          </p>
          <div className="actions">
            <a className="btn" href="#try">Try it live</a>
            <CopyCommand command="npm install rivkit" />
          </div>
        </div>
        <HeroDemo />
      </section>

      <section className="wrap" id="try">
        <div className="intro" data-agent-ignore="">
          <h2>Now try the real one</h2>
          <p>This is a working agent on a small demo app. Pick an example, press Run and watch it fill in the form.</p>
        </div>
        <Playground />
      </section>

      <section className="wrap how" data-agent-ignore="">
        <div className="intro"><h2>One step at a time</h2></div>
        <ol>
          <li>
            <div className="mini read" aria-hidden="true">
              {["Name", "Email", "Create account"].map((t, i) => <p key={t}><b>{i + 1}</b>{t}</p>)}
            </div>
            <h3>It reads the page</h3>
            <p>The widget lists the buttons, links and fields on the current page, along with its text.</p>
          </li>
          <li>
            <div className="mini pick" aria-hidden="true">
              {["Click", "Type text", "Select"].map((t) => <p key={t}>{t}</p>)}
            </div>
            <h3>It picks one action</h3>
            <p>Your agent server asks an AI model what to do next, and checks that it’s possible on this page.</p>
          </li>
          <li>
            <div className="mini act" aria-hidden="true"><p>Create account</p><i /></div>
            <h3>It acts, then looks again</h3>
            <p>The widget performs the action and re-reads the page, until the request is done or it gets stuck.</p>
          </li>
        </ol>
      </section>

      <section className="closing" data-agent-ignore="">
        <div className="wrap">
          <h2>Give your app a pair of hands.</h2>
          <div className="actions">
            <CopyCommand command="npm install rivkit" />
            <Link className="btn" href="/docs">Read the docs</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
