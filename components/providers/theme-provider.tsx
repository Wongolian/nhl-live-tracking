"use client";

import * as React from "react";
import { SWRConfig } from "swr";

const network = {
  errorRetryCount: 2,
  errorRetryInterval: 15000,
  focusThrottleInterval: 15000,
};
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <SWRConfig value={network}>
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
      </SWRConfig>
    </NextThemesProvider>
  );
}
