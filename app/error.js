"use client";

import { useEffect } from "react";
import { Button } from "@heroui/react";

export default function Error({ error, reset }) {
  useEffect(() => {
    console.error("Scoreboard error:", error);
  }, [error]);

  return (
    <div className="w-full px-3 sm:px-5 py-6">
      <div className="rounded-xl border border-red-200 bg-white p-4 text-neutral-900">
        <h2 className="text-sm font-bold text-red-700">
          Something went wrong loading the scoreboard
        </h2>
        <p className="mt-1 text-xs text-neutral-600">
          {error?.message || "Unexpected rendering error."}
        </p>
        <div className="mt-3">
          <Button size="sm" variant="bordered" onPress={() => reset()}>
            Try again
          </Button>
        </div>
      </div>
    </div>
  );
}