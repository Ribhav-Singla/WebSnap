"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Header() {
  const path = usePathname();
  const current = (href) => (path === href ? "page" : undefined);

  function toggleTheme() {
    const root = document.documentElement;
    const theme = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = theme;
    try { localStorage.setItem("theme", theme); } catch { /* storage blocked: the choice lasts for this visit */ }
  }

  return (
    <header className="top" data-agent-ignore="">
      <div className="wrap">
        <Link href="/" className="brand">Rivkit</Link>
        <nav aria-label="Main">
          <Link href="/" aria-current={current("/")}>Demo</Link>
          <Link href="/docs" aria-current={current("/docs")}>Docs</Link>
          <a href="https://www.npmjs.com/package/rivkit">npm</a>
        </nav>
        <span className="tagline">Request → Done</span>
        <button type="button" className="theme" onClick={toggleTheme} aria-label="Switch between light and dark theme">
          <svg className="sun" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
          <svg className="moon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.500z" /></svg>
        </button>
      </div>
    </header>
  );
}
