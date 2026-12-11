"use client";

import { useEffect } from "react";
import { Alert, Button } from "@heroui/react";

export default function ErrorPage({ error, retry }) {
  useEffect(() => {
    console.error("Scoreboard error:", error);
  }, [error]);

  const message =
    error instanceof Error && error.message
      ? error.message
      : "Unexpected rendering error.";

  return (
    <div className="mx-auto w-full max-w-2xl px-3 sm:px-5 py-6">
      <Alert status="danger">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>Something went wrong loading the scoreboard</Alert.Title>
          <Alert.Description>{message}</Alert.Description>
          <div className="mt-3">
            <Button size="sm" variant="outline" onPress={() => retry()}>
              Try again
            </Button>
          </div>
        </Alert.Content>
      </Alert>
    </div>
  );
}
