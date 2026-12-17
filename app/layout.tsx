import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Manrope, Space_Grotesk } from "next/font/google";
import { GoalAlertWatcher } from "@/components/layout/goal-alert-watcher";
import { ThemeProvider } from "@/components/providers/theme-provider";
import "./globals.css";
import "./match.css";

const display = Space_Grotesk({
  subsets: ["latin"],
  weight: "700",
  variable: "--font-display",
  display: "swap",
});

const inter = Manrope({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Overtime - NHL Scoreboard & Game Center",
    template: "%s - Overtime",
  },
  description:
    "Clean, real-time NHL scoreboard, live boxscores, multi-game command center, player watchlist, NHL EDGE tracking, and playoff brackets.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Overtime",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#101015" },
    { media: "(prefers-color-scheme: dark)", color: "#101015" },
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
