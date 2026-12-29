import { Inter, JetBrains_Mono } from "next/font/google";
import { Header } from "../components/Header";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

const title = "rivkit: an AI agent for your React app";
const description = "A React component that clicks, types and fills in forms on your page from a plain-language request. Try it live.";

export const metadata = { title, description, openGraph: { title, description, type: "website" } };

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
