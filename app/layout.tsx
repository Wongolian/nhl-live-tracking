import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { AppChromeShell } from "@/components/layout/app-chrome-shell";
import { AppHeader } from "@/components/layout/app-header";
import { GoalAlertWatcher } from "@/components/layout/goal-alert-watcher";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import {
  ScoreTickerBar,
  ScoreTickerSkeleton,
} from "@/components/layout/score-ticker-bar";
import { ThemeProvider } from "@/components/providers/theme-provider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "NHL Live — Scoreboard & Game Center",
    template: "%s — NHL Live",
  },
  description:
    "Clean, real-time NHL scoreboard, live boxscores, multi-game command center, player watchlist, NHL EDGE tracking, and playoff brackets.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "NHL Live",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#090d16" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased overflow-x-clip">
        <ThemeProvider>
          <AppChromeShell
            header={<AppHeader />}
            ticker={
              <Suspense fallback={<ScoreTickerSkeleton />}>
                <ScoreTickerBar />
              </Suspense>
            }
            overlays={
              <Suspense fallback={null}>
                <MobileBottomNav />
              </Suspense>
            }
          >
            {children}
          </AppChromeShell>
          <Suspense fallback={null}>
            <GoalAlertWatcher />
          </Suspense>
        </ThemeProvider>
      </body>
    </html>
  );
}
