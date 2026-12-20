"use client";

import * as React from "react";
import { SWRConfig, type SWRConfiguration } from "swr";
import { RequestError } from "@/lib/fetcher";

const network: SWRConfiguration = {
  focusThrottleInterval: 15000,
  onErrorRetry(error, _key, _config, revalidate, options) {
    if (options.retryCount > 2) return;
    const status = error instanceof RequestError ? error.status : 0;
    if (status >= 400 && status < 500 && status !== 408 && status !== 429)
      return;
    const delay =
      (error instanceof RequestError && error.retryAfter) ||
      (status === 429 ? 60 : 15);
    if (delay < 2147483)
      setTimeout(() => void revalidate(options), delay * 1000);
  },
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
