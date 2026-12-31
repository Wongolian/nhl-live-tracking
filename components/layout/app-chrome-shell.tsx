"use client";

import { Suspense, type ReactNode } from "react";
import { usePathname } from "next/navigation";

function ChromeGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/widget")) return null;
  return <>{children}</>;
}

function TickerGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/" || pathname?.startsWith("/widget")) return null;
  return <>{children}</>;
}

export function AppChromeShell({
  header,
  ticker,
  footer,
  children,
  overlays,
}: {
  header: ReactNode;
  ticker: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  overlays: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={null}>
        <ChromeGate>{header}</ChromeGate>
        <TickerGate>{ticker}</TickerGate>
      </Suspense>
      <div className="flex-1">{children}</div>
      <Suspense fallback={null}>
        <ChromeGate>
          {footer}
          <div className="h-20 md:h-0" aria-hidden="true" />
          {overlays}
        </ChromeGate>
      </Suspense>
    </div>
  );
}
