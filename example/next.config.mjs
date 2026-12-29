import { fileURLToPath } from "node:url";

/** @type {import("next").NextConfig} */
export default {
  // This folder is the whole app, even though it sits inside a larger repo.
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
};
