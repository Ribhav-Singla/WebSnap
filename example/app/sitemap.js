import { SITE_URL } from "../lib/site";

// Served at /sitemap.xml. Add new public pages here.
export default function sitemap() {
  return ["/", "/docs"].map((path) => ({ url: new URL(path, SITE_URL).href }));
}
