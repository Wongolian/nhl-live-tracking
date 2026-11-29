import { Suspense } from "react";
import { Card, Skeleton } from "@heroui/react";
import NavbarTop from "./components/common/NavbarTop";
import ScoreboardServer from "./components/games/ScoreboardServer";

function ScoreboardFallback() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 px-3 sm:px-5 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-44 rounded-lg" />
          <Skeleton className="h-4 w-28 rounded-md" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-44 rounded-xl" />
          <Skeleton className="h-8 w-28 rounded-full" />
        </div>
      </div>
      <div className="flex gap-1.5 overflow-hidden">
        {Array.from({ length: 7 }).map((_, idx) => (
          <Skeleton key={idx} className="h-9 w-24 shrink-0 rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {Array.from({ length: 8 }).map((_, idx) => (
          <Card key={idx} className="gap-3 p-3.5">
            <Card.Header className="gap-2">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-24 rounded-md" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            </Card.Header>
            <Card.Content className="gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="size-8 rounded-full" />
                  <Skeleton className="h-4 w-28 rounded-md" />
                </div>
                <Skeleton className="h-5 w-8 rounded-md" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="size-8 rounded-full" />
                  <Skeleton className="h-4 w-24 rounded-md" />
                </div>
                <Skeleton className="h-5 w-8 rounded-md" />
              </div>
            </Card.Content>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function Page({ searchParams }) {
  return (
    <div className="min-h-screen bg-background text-foreground pb-10">
      <NavbarTop />
      <main className="pt-5">
        <Suspense fallback={<ScoreboardFallback />}>
          <ScoreboardServer searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
