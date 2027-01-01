import { ImageResponse } from "next/og";

// The preview image shown when a link to the site is shared.
export const alt = "rivkit: an AI agent for your React app";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#f3eee7", color: "#1f1e1c" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 40, color: "#b0502a" }}>
          <svg width="72" height="72" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#b5512a" /><path d="M10 7v17l4.6-4.2 3 6.2 3.4-1.6-3-6.1 6-.6z" fill="#fff" /></svg>
          rivkit
        </div>
        <div style={{ display: "flex", fontSize: 92, lineHeight: 1.05, letterSpacing: -4 }}>Tell the page what you want done.</div>
        <div style={{ display: "flex", fontSize: 34, color: "#69625a" }}>An AI agent for your React app. npm install rivkit</div>
      </div>
    ),
    size,
  );
}
