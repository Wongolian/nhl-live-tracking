import { Suspense, ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlayerProfileClient } from "@/components/player/player-profile-client";
import { Skeleton } from "@/components/ui/skeleton";
import { ProfileSkeleton, TableSkeleton } from "@/components/ui/loading-skeletons";
import { DirectionalTransition } from "@/components/ui/view-transition-wrappers";
import { PLAYER_ID_REGEX } from "@/lib/cacheKeys";
import { fetchNhlPlayerGameLog, fetchNhlPlayerHeader, fetchNhlPlayerLanding } from "@/lib/nhl";

interface PlayerRouteProps {
  params: Promise<{ playerId: string }>;
}

export async function generateMetadata({
  params,
}: PlayerRouteProps): Promise<Metadata> {
  const { playerId } = await params;
  if (!PLAYER_ID_REGEX.test(playerId)) {
    return { title: "Player Not Found" };
  }

  try {
    const player = await fetchNhlPlayerHeader(playerId);
    if (player) {
      const name = `${player.firstName?.default ?? ""} ${
        player.lastName?.default ?? ""
      }`.trim();
      return {
        title: name || "Player Profile",
        description: `${name} NHL monthly game logs, standard & extra stats, Corsi/Fenwick possession, per-60 rates, and NHL EDGE tracking.`,
      };
    }
  } catch {
    // Fall back to default metadata
  }

  return { title: "Player Profile" };
}

function PlayerFallback() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-3 sm:px-5 lg:px-6">
      <Skeleton className="h-8 w-32" />
      <ProfileSkeleton />
      <Skeleton className="h-9 w-80" />
      <TableSkeleton label="Loading player statistics" />
    </div>
  );
}

async function PlayerLoader({ params }: PlayerRouteProps) {
  const { playerId } = await params;
  if (!PLAYER_ID_REGEX.test(playerId)) {
    notFound();
  }

  const gameLog = fetchNhlPlayerGameLog(playerId)
    .then(result => result?.gameLog ?? null)
    .catch(() => null);
  const player = await fetchNhlPlayerLanding(playerId);
  if (!player) {
    notFound();
  }

  return (
    <PlayerProfileClient player={player} gameLog={gameLog} />
  );
}

export default function PlayerProfilePage({ params }: PlayerRouteProps) {
  return (
    <DirectionalTransition>
      <main className="pt-5">
        <Suspense
          fallback={
            <ViewTransition exit="slide-down">
              <PlayerFallback />
            </ViewTransition>
          }
        >
          <ViewTransition enter="slide-up" default="none">
            <PlayerLoader params={params} />
          </ViewTransition>
        </Suspense>
      </main>
    </DirectionalTransition>
  );
}
