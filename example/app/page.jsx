import Link from "next/link";
import { HeroArt } from "../components/HeroArt";
import { Playground } from "../components/Playground";

export default function Page() {
  return (
    <main className="wrap">
      <section className="hero" data-agent-ignore="">
        <div>
          <h1>Tell the page what you want done.</h1>
          <p>
            Sign-ups, orders, settings: type or say a request, and the agent clicks, types and picks options on the
            page for you. Add it to any React app with one component.
          </p>
        </div>
        <HeroArt />
      </section>

      <Playground />

      <section className="card how" data-agent-ignore="">
        <div className="card-head"><h2><i>03</i>How it works</h2><Link className="meta" href="/docs">Read the docs</Link></div>
        <ol>
          <li><h3>Read</h3><p>The widget lists the buttons, links and fields on the current page, along with its text.</p></li>
          <li><h3>Choose</h3><p>Your agent server asks an AI model for the one next action, and checks that it’s possible on this page.</p></li>
          <li><h3>Act</h3><p>The widget performs that action and reads the page again, until the request is done or it gets stuck.</p></li>
        </ol>
      </section>
    </main>
  );
}
