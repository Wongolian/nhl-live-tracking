import { Suspense, type ReactNode } from "react";
import { AppChromeShell } from "@/components/layout/app-chrome-shell";
import { AppHeader } from "@/components/layout/app-header";
import { CloudSyncHydrator } from "@/components/layout/cloud-sync-hydrator";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import "../rinkside.css";
import "../studio.css";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col site">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <CloudSyncHydrator />
      <Suspense fallback={<div className="h-16" />}>
        <AppHeader />
      </Suspense>
      <Suspense fallback={null}>
        <AppChromeShell />
      </Suspense>
      <div id="content" tabIndex={-1} className="flex-1">
        {children}
      </div>
      <SiteFooter />
      <div className="h-20 md:hidden" aria-hidden="true" />
      <Suspense fallback={null}>
        <MobileBottomNav />
      </Suspense>
    </div>
  );
}
