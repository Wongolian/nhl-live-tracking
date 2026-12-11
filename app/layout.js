import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata = {
  title: "NHL Live Scoreboard",
  description: "Live NHL scores, periods, scoring summaries, and highlights",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const THEME_INIT_SCRIPT = `(function(){try{var k="nhl-scoreboard-theme";var s=localStorage.getItem(k);var d=s==="dark"||(!s&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);var t=d?"dark":"light";var r=document.documentElement;r.classList.toggle("dark",d);r.classList.toggle("light",!d);r.setAttribute("data-theme",t);}catch(e){}})()`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="light" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body
        className={`${inter.className} min-h-screen bg-background text-foreground antialiased overflow-x-clip`}
      >
        {children}
      </body>
    </html>
  );
}
