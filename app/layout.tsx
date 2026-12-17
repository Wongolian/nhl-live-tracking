import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Inter, Barlow_Condensed } from "next/font/google";
import { GoalAlertWatcher } from "@/components/layout/goal-alert-watcher";
import { ThemeProvider } from "@/components/providers/theme-provider";
import "./globals.css";

const display = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-display",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Rinkside - NHL Scoreboard & Game Center",
    template: "%s - Rinkside",
  },
  description:
    "Clean, real-time NHL scoreboard, live boxscores, multi-game command center, player watchlist, NHL EDGE tracking, and playoff brackets.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Rinkside",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0a1422" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1422" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={[inter.variable, display.variable].join(" ")}
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://assets.nhle.com" />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased overflow-x-clip">
        <ThemeProvider>
          {children}
          <Suspense fallback={null}>
            <GoalAlertWatcher />
          </Suspense>
        </ThemeProvider>
      </body>
    </html>
  );
}
