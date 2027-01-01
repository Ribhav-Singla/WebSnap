// The site's public address. Change it here if the site moves to another domain.
export const SITE_URL = "https://rivkit-agent.vercel.app";
export const SITE_NAME = "rivkit";

// Drawn by app/opengraph-image.jsx. Named here because a page's own openGraph replaces the inherited image.
const IMAGE = { url: "/opengraph-image", width: 1200, height: 630, type: "image/png", alt: "rivkit: an AI agent for your React app" };

// Title, description, canonical URL and social tags for one page.
export const pageMetadata = ({ title, description, path }) => ({
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path, siteName: SITE_NAME, locale: "en_US", type: "website", images: [IMAGE] },
  twitter: { card: "summary_large_image", title, description, images: [IMAGE] },
});
