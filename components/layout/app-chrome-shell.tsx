"use client";

import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";

const Ticker = dynamic(
  () => import("./score-ticker-bar").then((m) => m.ScoreTickerBar),
  { loading: () => <div className="h-17" /> },
);

export function AppChromeShell() {
  const path = usePathname();
  if (path === "/" || path === "/multiview") return null;
  return <Ticker />;
}
