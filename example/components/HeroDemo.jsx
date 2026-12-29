"use client";

// The hero animation: a request is typed, then a cursor fills in and submits a small form, on a loop.
// It is a drawing made of divs, not a real form. The live agent is in Playground.jsx.
import { useEffect, useRef, useState } from "react";

const REQUEST = "Sign me up as Asha on the Pro plan";
const BLANK = { request: "", name: "", email: "", plan: "Free", terms: false, at: null, press: false, done: false, status: "Waiting for a request" };
const FILLED = { ...BLANK, request: REQUEST, name: "Asha", email: "asha@example.com", plan: "Pro", terms: true, status: "Ready to submit" };

export function HeroDemo() {
  const [s, setS] = useState(BLANK);
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(false);
  const root = useRef(null);
  const cursor = useRef(null);
  const spots = useRef({});
  const spot = (name) => (node) => { spots.current[name] = node; };

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setS(FILLED);
      setPlaying(false);
    }
    const seen = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.2 });
    seen.observe(root.current);
    return () => seen.disconnect();
  }, []);

  // Runs only while visible. Pausing keeps the current frame; playing again starts the scene over.
  useEffect(() => {
    if (!playing || !inView) return;
    let live = true, timer;
    const set = (change) => live && setS((old) => ({ ...old, ...change }));
    // Never resolves once stopped, so the scene simply ends at that point.
    const wait = (ms) => new Promise((next) => { timer = setTimeout(() => live && next(), ms); });
    const type = async (key, text, speed) => {
      for (let i = 1; i <= text.length; i++) { set({ [key]: text.slice(0, i) }); await wait(speed); }
    };
    const press = async () => { set({ press: true }); await wait(170); set({ press: false }); };
    const go = async (at, status) => { set({ at, status }); await wait(720); await press(); };

    (async () => {
      while (live) {
        set(BLANK);
        await wait(900);
        await type("request", REQUEST, 38);
        set({ status: "Reading the page" });
        await wait(800);
        await go("name", "Typing the name");
        await type("name", FILLED.name, 85);
        await go("email", "Typing the email");
        await type("email", FILLED.email, 42);
        await go("plan", "Choosing Pro");
        set({ plan: "Pro" });
        await wait(350);
        await go("terms", "Accepting the terms");
        set({ terms: true });
        await wait(250);
        await go("submit", "Submitting the form");
        set({ done: true, at: null, status: "Done in 5 steps" });
        await wait(3400);
      }
    })();
    return () => { live = false; clearTimeout(timer); };
  }, [playing, inView]);

  // Point the cursor at the current field. offsetLeft/Top are relative to .hd-app, which holds both.
  useEffect(() => {
    const target = spots.current[s.at];
    const x = target ? target.offsetLeft + Math.min(target.offsetWidth * 0.62, 190) : 300;
    const y = target ? target.offsetTop + target.offsetHeight * 0.55 : 330;
    cursor.current.style.transform = `translate(${x}px, ${y}px)`;
  }, [s.at, s.done]);

  const field = (name) => `hd-field${s.at === name ? " on" : ""}`;
  const caret = (name) => s.at === name && <i className="hd-caret" />;

  return (
    <div className="hd" ref={root}>
      <div role="img" aria-label="Animation: a request to sign up is typed, then the agent fills in the form and submits it.">
        <div className="hd-ask" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z" /></svg>
          <span>{s.request || <em>Ask for anything on this page</em>}{!s.status.startsWith("Waiting") ? null : <i className="hd-caret" />}</span>
        </div>
        <div className="hd-app" aria-hidden="true">
          <div className={`hd-form${s.done ? " gone" : ""}`}>
            <strong>Create your account</strong>
            <div><small>Name</small><div className={field("name")} ref={spot("name")}>{s.name}{caret("name")}</div></div>
            <div><small>Email</small><div className={field("email")} ref={spot("email")}>{s.email}{caret("email")}</div></div>
            <div><small>Plan</small>
              <div className={`hd-plans${s.at === "plan" ? " on" : ""}`}>
                {["Free", "Pro", "Team"].map((p) => <span key={p} ref={p === "Pro" ? spot("plan") : undefined} className={s.plan === p ? "picked" : ""}>{p}</span>)}
              </div>
            </div>
            <div className="hd-terms" ref={spot("terms")}>
              <b className={s.terms ? "ticked" : ""}><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg></b>I accept the terms
            </div>
            <div className={`hd-submit${s.at === "submit" && s.press ? " down" : ""}`} ref={spot("submit")}>Create account</div>
          </div>
          <div className={`hd-done${s.done ? " show" : ""}`}>
            <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="29" /><path d="M20 33l8.5 8.5L45 24" /></svg>
            <strong>Welcome, Asha</strong>
            <span>Your Pro account is ready.</span>
          </div>
          <div className={`hd-cursor${s.at ? " show" : ""}${s.press ? " press" : ""}`} ref={cursor}>
            <svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2.5v17l4.7-4.3 3.1 6.6 3.3-1.6-3.1-6.4 6.5-.7z" /></svg>
          </div>
        </div>
      </div>
      <div className="hd-foot">
        <span className={s.done ? "ok" : ""}><i />{s.status}</span>
        <button type="button" onClick={() => setPlaying(!playing)}>{playing ? "Pause" : "Play"} animation</button>
      </div>
    </div>
  );
}
