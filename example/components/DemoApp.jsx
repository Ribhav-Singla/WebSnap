"use client";

// The page the agent works on.
import { useState } from "react";
import { PRODUCTS, SCENES } from "../lib/demo";

export function DemoApp({ scene, onScene }) {
  return (
    <div className="demo">
      <div className="demo-tabs" role="tablist" aria-label="Demo pages">
        {SCENES.map((s) => (
          <button key={s.id} type="button" role="tab" id={`tab-${s.id}`} aria-controls={`panel-${s.id}`}
            aria-selected={scene === s.id} onClick={() => onScene(s.id)}>
            {s.label}
          </button>
        ))}
      </div>
      {/* Every panel stays mounted, so a cart or a half-filled form survives switching tabs. */}
      <Panel id="signup" scene={scene}><SignUp /></Panel>
      <Panel id="shop" scene={scene}><Shop /></Panel>
      <Panel id="settings" scene={scene}><Settings /></Panel>
    </div>
  );
}

function Panel({ id, scene, children }) {
  return (
    <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} hidden={scene !== id} className="demo-panel">
      {children}
    </div>
  );
}

function SignUp() {
  const [sent, setSent] = useState(null);
  if (sent) {
    return (
      <div className="result" role="status">
        <h3>Welcome, {sent.name}</h3>
        <p>Your {sent.plan} account is ready. We used {sent.email}.</p>
        <button type="button" className="btn quiet" onClick={() => setSent(null)}>Create another account</button>
      </div>
    );
  }
  return (
    <form className="fields" onSubmit={(e) => { e.preventDefault(); setSent(Object.fromEntries(new FormData(e.currentTarget))); }}>
      <h3>Create your account</h3>
      <label>Name<input name="name" autoComplete="off" required /></label>
      <label>Email<input name="email" type="email" autoComplete="off" required /></label>
      <label>Plan
        <select name="plan" defaultValue="Free">
          <option>Free</option>
          <option>Pro</option>
          <option>Team</option>
        </select>
      </label>
      <label className="check"><input name="terms" type="checkbox" required />I accept the terms</label>
      <button type="submit" className="btn">Create account</button>
    </form>
  );
}

function Shop() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [cart, setCart] = useState({});
  const [order, setOrder] = useState(null);

  const products = PRODUCTS.filter((p) =>
    (category === "All" || p.category === category) && p.name.toLowerCase().includes(query.trim().toLowerCase()));
  const lines = PRODUCTS.filter((p) => cart[p.id]).map((p) => ({ ...p, quantity: cart[p.id] }));
  const total = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);

  const add = (id) => { setOrder(null); setCart((c) => ({ ...c, [id]: (c[id] || 0) + 1 })); };
  const remove = (id) => setCart(({ [id]: _, ...rest }) => rest);

  return (
    <div className="shop">
      <h3>Shop</h3>
      <div className="filters">
        <label>Search products<input type="search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <label>Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {["All", ...new Set(PRODUCTS.map((p) => p.category))].map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      </div>
      <ul className="products">
        {products.map((p) => (
          <li key={p.id}>
            <span>{p.name}<small>{p.category}</small></span>
            <span className="price">${p.price}</span>
            <button type="button" className="btn small" aria-label={`Add ${p.name} ($${p.price}) to cart`} onClick={() => add(p.id)}>Add</button>
          </li>
        ))}
        {!products.length && <li className="empty">No products match. Clear the search or pick another category.</li>}
      </ul>
      <section className="cart" aria-label="Cart">
        <h4>Cart</h4>
        {order && <p className="notice" role="status">Order placed: {order}</p>}
        {!lines.length && !order && <p className="muted">Your cart is empty.</p>}
        {lines.length > 0 && (
          <>
            <ul>
              {lines.map((l) => (
                <li key={l.id}>
                  <span>{l.quantity} × {l.name}</span>
                  <span className="price">${l.price * l.quantity}</span>
                  <button type="button" className="link" aria-label={`Remove ${l.name} from cart`} onClick={() => remove(l.id)}>Remove</button>
                </li>
              ))}
            </ul>
            <button type="button" className="btn" onClick={() => {
              setOrder(`${lines.map((l) => `${l.quantity} × ${l.name}`).join(", ")}, $${total} total`);
              setCart({});
            }}>Place order (${total})</button>
          </>
        )}
      </section>
    </div>
  );
}

function Settings() {
  const [saved, setSaved] = useState(null);
  function save(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const onOff = (name) => (f.has(name) ? "on" : "off");
    setSaved(`${f.get("language")}, ${f.get("theme").toLowerCase()} theme, product emails ${onOff("product")}, marketing emails ${onOff("marketing")}, two-step sign-in ${onOff("twostep")}`);
  }
  return (
    <form className="fields" onSubmit={save} onInput={() => setSaved(null)}>
      <h3>Settings</h3>
      <label>Language
        <select name="language" defaultValue="English">
          {["English", "Hindi", "Spanish", "French", "Japanese"].map((l) => <option key={l}>{l}</option>)}
        </select>
      </label>
      <fieldset>
        <legend>Theme</legend>
        {["Light", "Dark", "System"].map((t) => (
          <label key={t} className="check"><input type="radio" name="theme" value={t} defaultChecked={t === "Light"} />{t}</label>
        ))}
      </fieldset>
      <label className="check"><input type="checkbox" name="product" defaultChecked />Product update emails</label>
      <label className="check"><input type="checkbox" name="marketing" defaultChecked />Marketing emails</label>
      <label className="check"><input type="checkbox" name="twostep" />Two-step sign-in</label>
      <button type="submit" className="btn">Save settings</button>
      {saved && <p className="notice" role="status">Settings saved: {saved}.</p>}
    </form>
  );
}
