import { Suspense, ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlayerProfileClient } from "@/components/player/player-profile-client";
import { Skeleton } from "@/components/ui/skeleton";
import { DirectionalTransition } from "@/components/ui/view-transition-wrappers";
import { PLAYER_ID_REGEX } from "@/lib/cacheKeys";
import {
  fetchEdgeGoalieDetail,
  fetchEdgeSkaterDetail,
  fetchNhlPlayerGameLog,
  fetchNhlPlayerLanding,
  fetchPlayerAdvancedStats,
} from "@/lib/nhl";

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
    const player = await fetchNhlPlayerLanding(playerId);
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
      <Skeleton className="h-52 w-full rounded-2xl" />
      <Skeleton className="h-9 w-80" />
      <Skeleton className="h-80 w-full rounded-xl" />
    </div>
  );
}

async function PlayerLoader({ params }: PlayerRouteProps) {
  const { playerId } = await params;
  if (!PLAYER_ID_REGEX.test(playerId)) {
    notFound();
  }

  // Start game log in parallel with landing since it does not depend on player.position.
  const gameLogPromise = fetchNhlPlayerGameLog(playerId).catch(() => null);
  const player = await fetchNhlPlayerLanding(playerId).catch(() => null);
  if (!player) {
    notFound();
  }

  const isGoalie = player.position === "G";

  const [gameLogRes, advancedStats, skaterEdge, goalieEdge] = await Promise.all([
    gameLogPromise,
    fetchPlayerAdvancedStats(playerId, isGoalie, 2).catch(() => null),
    !isGoalie ? fetchEdgeSkaterDetail(playerId).catch(() => null) : Promise.resolve(null),
    isGoalie ? fetchEdgeGoalieDetail(playerId).catch(() => null) : Promise.resolve(null),
  ]);

  return (
    <PlayerProfileClient
      player={player}
      gameLog={gameLogRes?.gameLog ?? []}
      initialAdvancedStats={advancedStats}
      skaterEdge={skaterEdge}
      goalieEdge={goalieEdge}
    />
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
