import { Suspense } from "react";
import { ScoreboardServer } from "@/components/scoreboard/scoreboard-server";
import { Skeleton } from "@/components/ui/skeleton";

export default function Scores({ searchParams }: PageProps<"/">) {
  return (
    <main>
      <Suspense
        fallback={
          <div aria-label="Loading scoreboard" aria-busy="true">
            <div className="arena">
              <div className="wrap">
                <h1>Scoreboard</h1>
              </div>
            </div>
            <div className="wrap matches py-8">
              {[1, 2, 3, 4].map((id) => (
                <Skeleton key={id} className="h-60" />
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
