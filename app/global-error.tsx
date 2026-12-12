"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-neutral-950 p-6 font-sans text-neutral-100">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-neutral-800 bg-neutral-900 p-6">
          <h1 className="text-base font-semibold">Application Error</h1>
          <p className="text-xs leading-relaxed text-neutral-400">
            {error.message || "Something went wrong loading the NHL scoreboard."}
          </p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-8 cursor-pointer items-center justify-center rounded-md bg-white px-3 text-xs font-semibold text-neutral-950 hover:bg-neutral-200"
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
