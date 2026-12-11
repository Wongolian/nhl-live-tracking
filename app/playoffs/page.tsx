import { Suspense } from "react";
import type { Metadata } from "next";
import { PlayoffBracketClient } from "@/components/playoffs/playoff-bracket-client";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchNhlPlayoffBracket } from "@/lib/nhl";

export const metadata: Metadata = {
  title: "Stanley Cup Playoffs",
  description:
    "Interactive 16-team NHL Stanley Cup Playoff bracket with round-by-round series schedules, scores, and direct Game Center links.",
};

const DEFAULT_PLAYOFF_YEAR = 2026;

function PlayoffsFallback() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-3 sm:px-5 lg:px-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

async function PlayoffsLoader() {
  const initialData = await fetchNhlPlayoffBracket(DEFAULT_PLAYOFF_YEAR).catch(
    () => null
  );

  return (
    <PlayoffBracketClient
      initialYear={DEFAULT_PLAYOFF_YEAR}
      initialData={initialData}
    />
  );
}

export default function PlayoffsPage() {
  return (
    <main className="pt-5">
      <Suspense fallback={<PlayoffsFallback />}>
        <PlayoffsLoader />
      </Suspense>
    </main>
  );
}
