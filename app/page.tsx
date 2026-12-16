import { Suspense, ViewTransition } from "react";
import { ScoreboardServer } from "@/components/scoreboard/scoreboard-server";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DirectionalTransition } from "@/components/ui/view-transition-wrappers";

function ScoreboardFallback() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-5 px-3 sm:px-5 lg:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-28" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-8 w-8" />
          <Skeleton className="h-8 w-28" />
        </div>
      </div>

      <div className="flex gap-1.5 overflow-hidden">
        {Array.from({ length: 7 }).map((_, idx) => (
          <Skeleton key={idx} className="h-8 w-24 shrink-0" />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <Card key={idx} className="gap-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-5 w-16" />
            </div>
            <div className="space-y-2.5 py-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Skeleton className="size-8 rounded-full" />
                  <Skeleton className="h-4 w-28" />
                </div>
                <Skeleton className="h-5 w-8" />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Skeleton className="size-8 rounded-full" />
                  <Skeleton className="h-4 w-24" />
                </div>
                <Skeleton className="h-5 w-8" />
              </div>
            </div>
            <Skeleton className="h-4 w-full" />
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function ScoreboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <DirectionalTransition>
      <main className="pt-6">
        <Suspense
          fallback={
            <ViewTransition exit="slide-down">
              <ScoreboardFallback />
            </ViewTransition>
          }
        >
          <ViewTransition enter="slide-up" default="none">
            <ScoreboardServer searchParams={searchParams} />
          </ViewTransition>
        </Suspense>
      </main>
    </DirectionalTransition>
  );
}
