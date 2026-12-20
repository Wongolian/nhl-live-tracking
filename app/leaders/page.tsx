import { connection } from "next/server";
import { Suspense } from "react";
import type { Metadata } from "next";
import { LeadersClient } from "@/components/leaders/leaders-client";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchNhlGoalieLeaders, fetchNhlSkaterLeaders } from "@/lib/nhl";

export const metadata: Metadata = {
  title: "League Leaders",
  description:
    "Current NHL skater and goalie statistical leaders across points, goals, assists, save percentage, GAA, and shutouts.",
};

function LeadersFallback() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-3 sm:px-5 lg:px-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="h-9 w-48" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <Skeleton key={idx} className="h-96 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

async function LeadersLoader() {
  await connection();
  const [skaters, goalies] = await Promise.all([
    fetchNhlSkaterLeaders(15).catch(() => null),
    fetchNhlGoalieLeaders(15).catch(() => null),
  ]);

  if (!skaters && !goalies) throw new Error("NHL rankings are unavailable.");
  return <LeadersClient skaters={skaters ?? {}} goalies={goalies ?? {}} />;
}

export default function LeadersPage() {
  return (
    <main className="pt-6">
      <Suspense fallback={<LeadersFallback />}>
        <LeadersLoader />
      </Suspense>
    </main>
  );
}
