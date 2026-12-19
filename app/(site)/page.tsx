import { Suspense } from "react";
import { ScoreboardServer } from "@/components/scoreboard/scoreboard-server";
import { MatchSkeleton } from "@/components/ui/loading-skeletons";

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
            <div className="wrap grid gap-3 py-8 md:grid-cols-2">
              {[1, 2, 3, 4].map((id) => (
                <MatchSkeleton key={id} />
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
