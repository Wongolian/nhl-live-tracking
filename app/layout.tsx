import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Inter, Barlow_Condensed } from "next/font/google";
import { AppChromeShell } from "@/components/layout/app-chrome-shell";
import { AppHeader } from "@/components/layout/app-header";
import { AutoHideScrollbars } from "@/components/layout/auto-hide-scrollbars";
import { CloudSyncHydrator } from "@/components/layout/cloud-sync-hydrator";
import { GoalAlertWatcher } from "@/components/layout/goal-alert-watcher";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import {
  ScoreTickerBar,
  ScoreTickerSkeleton,
} from "@/components/layout/score-ticker-bar";
import { ThemeProvider } from "@/components/providers/theme-provider";
import "./globals.css";
import "./rinkside.css";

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
    <html
      lang="en"
      className={[inter.variable, display.variable].join(" ")}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-background font-sans text-foreground antialiased overflow-x-clip">
        <ThemeProvider>
          <AutoHideScrollbars />
          <CloudSyncHydrator />
          <AppChromeShell
            header={<AppHeader />}
            ticker={
              <Suspense fallback={<ScoreTickerSkeleton />}>
                <ScoreTickerBar />
              </Suspense>
            }
            footer={<SiteFooter />}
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
