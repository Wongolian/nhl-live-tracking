"use client";

import { Suspense, type ReactNode } from "react";
import { usePathname } from "next/navigation";

function ChromeGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/widget")) return null;
  return <>{children}</>;
}

export function AppChromeShell({
  header,
  ticker,
  children,
  overlays,
}: {
  header: ReactNode;
  ticker: ReactNode;
  children: ReactNode;
  overlays: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={null}>
        <ChromeGate>
          {header}
          {ticker}
        </ChromeGate>
      </Suspense>
      <div className="flex-1">{children}</div>
      <Suspense fallback={null}>
        <ChromeGate>
          <div className="h-24 md:h-12" aria-hidden="true" />
          {overlays}
        </ChromeGate>
      </Suspense>
    </div>
  );
}
