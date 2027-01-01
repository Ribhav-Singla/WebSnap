import { Inter, JetBrains_Mono } from "next/font/google";
import { Header } from "../components/Header";
import { SITE_NAME, SITE_URL } from "../lib/site";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  verification: { google: "-1sJ_LNur8nLpcPspCb6nNOQ0h-gVu_rWH-IO4isb7c" }, // Google Search Console
};

// Runs before the first paint, so a saved or system dark theme does not flash light.
const THEME = `try{var t=localStorage.getItem("theme")}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body>
        <Header />
        {children}
        <footer className="wrap" data-agent-ignore="">
          <span>rivkit</span>
          <a href="https://www.npmjs.com/package/rivkit">View on npm</a>
        </footer>
      </body>
    </html>
  );
}
