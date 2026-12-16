import { useState } from "react";
import { createRoot } from "react-dom/client";
import { DynamicIsland } from "rivkit";

// A landing page to test the DynamicIsland variant against. Allow the mic, then say for example:
//   "open the pricing section"         "show me the testimonials"       "go to the FAQ"
//   "how do refunds work"              "search the docs for webhooks"
//   "sign up as Asha, asha@example.com, plan Pro, accept the terms and submit"
// Server: VITE_SERVER_URL (default http://localhost:8765). No API key is needed for now; set VITE_API_KEY to send one.
const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:8765";
const API_KEY = import.meta.env.VITE_API_KEY || "";

const TRY = [
  "open the pricing section",
  "show me the testimonials",
  "go to the FAQ",
  "how do refunds work",
  "search the docs for webhooks",
  "sign up as Asha, asha@example.com, plan Pro, accept the terms and submit",
];

const s = {
  page: { fontFamily: "system-ui, -apple-system, sans-serif", color: "#111827", lineHeight: 1.5 },
  nav: { position: "sticky", top: 0, display: "flex", gap: 20, alignItems: "center", padding: "14px 32px", background: "rgba(255,255,255,.9)", backdropFilter: "blur(8px)", borderBottom: "1px solid #e5e7eb", zIndex: 10 },
  link: { color: "#374151", textDecoration: "none", fontSize: 14 },
  section: { maxWidth: 880, margin: "0 auto", padding: "80px 32px", minHeight: "70vh", borderBottom: "1px solid #f3f4f6" },
  card: { padding: 20, border: "1px solid #e5e7eb", borderRadius: 12, background: "#fff" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 },
  input: { padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8, font: "inherit" },
  button: { padding: "9px 16px", border: "none", borderRadius: 8, background: "#111827", color: "#fff", font: "inherit", cursor: "pointer" },
};

function App() {
  const [sent, setSent] = useState(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);

  return (
    <div style={s.page}>
      <DynamicIsland serverUrl={SERVER_URL} apiKey={API_KEY} top={64} />

      <nav style={s.nav}>
        <strong style={{ marginRight: "auto" }}>Acme</strong>
        <a style={s.link} href="#features">Features</a>
        <a style={s.link} href="#plans">Plans</a>
        <a style={s.link} href="#faq">Help</a>
        <a style={s.link} href="#signup">Get started</a>
      </nav>

      <header style={{ ...s.section, minHeight: "60vh" }}>
        <h1 style={{ fontSize: 44, margin: "0 0 12px" }}>Build faster with Acme</h1>
        <p style={{ color: "#6b7280", fontSize: 18 }}>
          Talk to the island at the top of the page. It is always listening: allow the microphone, then say a command.
        </p>
        <div style={{ ...s.card, marginTop: 24, background: "#f9fafb" }}>
          <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 8 }}>Try saying</div>
          <ul style={{ margin: 0, paddingLeft: 18 }}>{TRY.map((t) => <li key={t}>"{t}"</li>)}</ul>
          <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 10 }}>Server: {SERVER_URL} · say "stop" or tap the island to cancel a run</div>
        </div>
      </header>

      <section id="features" style={s.section}>
        <h2>Features</h2>
        <div style={s.grid}>
          {["Realtime sync", "Webhooks", "Role-based access"].map((f) => <div key={f} style={s.card}><h3 style={{ marginTop: 0 }}>{f}</h3><p style={{ color: "#6b7280" }}>Short description of {f.toLowerCase()}.</p></div>)}
        </div>
      </section>

      <section id="plans" style={s.section}>
        <h2>Pricing</h2>
        <div style={s.grid}>
          {[["Free", "$0"], ["Pro", "$20 / month"], ["Team", "$50 / month"]].map(([n, p]) => <div key={n} style={s.card}><h3 style={{ marginTop: 0 }}>{n}</h3><p style={{ fontSize: 24, margin: 0 }}>{p}</p></div>)}
        </div>
      </section>

      <section style={s.section}>
        <h2>Testimonials</h2>
        <blockquote style={s.card}>"Acme cut our release time in half." — Priya, CTO</blockquote>
      </section>

      <section id="faq" style={s.section}>
        <h2>Frequently asked questions</h2>
        {/* Closed <details>: the agent opens the one it scrolls to. */}
        <details style={{ ...s.card, marginBottom: 10 }}><summary><h3 style={{ display: "inline", fontSize: 16 }}>How do refunds work?</h3></summary><p>Full refund within 30 days, no questions asked.</p></details>
        <details style={s.card}><summary><h3 style={{ display: "inline", fontSize: 16 }}>Can I change my plan later?</h3></summary><p>Yes, upgrade or downgrade any time.</p></details>
      </section>

      <section style={s.section}>
        <h2>Search the docs</h2>
        <form onSubmit={(e) => { e.preventDefault(); setResults(query); }} style={{ display: "flex", gap: 8 }}>
          <input type="search" aria-label="Search docs" placeholder="Search docs" value={query} onChange={(e) => setQuery(e.target.value)} style={{ ...s.input, flex: 1 }} />
          <button style={s.button}>Search</button>
        </form>
        {results && <p>3 results for <strong>{results}</strong>.</p>}
      </section>

      <section id="signup" style={s.section}>
        {sent ? (
          <h2>Thanks {sent.name}! Signed up for {sent.plan}.</h2>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); setSent(Object.fromEntries(new FormData(e.target))); }} style={{ display: "grid", gap: 10, maxWidth: 420 }}>
            <h2>Sign up</h2>
            <label>Name <input name="name" required style={s.input} /></label>
            <label>Email <input name="email" type="email" required style={s.input} /></label>
            <label>Plan
              <select name="plan" style={s.input}><option>Free</option><option>Pro</option><option>Team</option></select>
            </label>
            <label><input name="terms" type="checkbox" required /> I accept the terms</label>
            <button type="submit" style={s.button}>Create account</button>
          </form>
        )}
      </section>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
