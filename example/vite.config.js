import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

// By default "rivkit" is the local source in ../client/src, so client changes show up at once
// without building or publishing. Set RIVKIT=npm to test the published package instead.
const local = process.env.RIVKIT !== "npm";
const clientSrc = fileURLToPath(new URL("../client/src/index.js", import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: local ? { rivkit: clientSrc } : {},
  },
  server: { port: 5173, fs: { allow: [".."] } },
});
