import { Suspense } from "react";
import { ScoreboardServer } from "@/components/scoreboard/scoreboard-server";
import { Skeleton } from "@/components/ui/skeleton";

export default function Scores({ searchParams }: PageProps<"/">) {
  return (
    <main>
      <Suspense
        fallback={
          <div aria-label="Loading scoreboard" aria-busy="true">
            <div className="ot-agenda">
              <div className="wrap">
                <h1>Game day</h1>
              </div>
            </div>
            <div className="wrap grid gap-3 py-8">
              {[1, 2, 3, 4].map((id) => (
                <Skeleton key={id} className={id === 1 ? "h-80" : "h-24"} />
              ))}
            </div>
          </div>
        }
      >
        <ScoreboardServer searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
