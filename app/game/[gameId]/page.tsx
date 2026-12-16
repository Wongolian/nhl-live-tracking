import { Suspense, ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SWRConfig } from "swr";
import { GameCenterClient } from "@/components/game/game-center-client";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DirectionalTransition } from "@/components/ui/view-transition-wrappers";
import { GAME_ID_REGEX, gameDetailsKey, playByPlayKey } from "@/lib/cacheKeys";
import { fetchNhlGameDetails, fetchNhlPlayByPlay } from "@/lib/nhl";

interface GameRouteProps {
  params: Promise<{ gameId: string }>;
}

export async function generateMetadata({
  params,
}: GameRouteProps): Promise<Metadata> {
  const { gameId } = await params;

  if (!GAME_ID_REGEX.test(gameId)) {
    return { title: "Game Not Found" };
  }

  try {
    const data = await fetchNhlGameDetails(gameId);
    const away = data?.boxscore?.awayTeam ?? data?.landing?.awayTeam;
    const home = data?.boxscore?.homeTeam ?? data?.landing?.homeTeam;

    if (away?.abbrev && home?.abbrev) {
      const awayName = away.commonName?.default ?? away.abbrev;
      const homeName = home.commonName?.default ?? home.abbrev;
      return {
        title: `${away.abbrev} @ ${home.abbrev}`,
        description: `${awayName} at ${homeName} — live boxscore, interactive shot map, play-by-play, and matchup stats.`,
      };
    }
  } catch {
    // Fall back to default metadata
  }

  return {
    title: "Game Center",
    description:
      "NHL live game center, interactive shot map, play-by-play, boxscore, and matchup preview.",
  };
}

function GameCenterFallback() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-5 px-3 py-5 sm:px-5 lg:px-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-6 w-24" />
      </div>
      <Skeleton className="h-28 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.65fr_1fr]">
        <Card>
          <CardContent className="space-y-3 py-5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-72 w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-3 py-5">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-72 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

async function GameCenterLoader({ params }: GameRouteProps) {
  const { gameId } = await params;

  if (!GAME_ID_REGEX.test(gameId)) {
    notFound();
  }

  let initialData = null;
  let initialPbp = null;
  try {
    [initialData, initialPbp] = await Promise.all([
      fetchNhlGameDetails(gameId),
      fetchNhlPlayByPlay(gameId).catch(() => null),
    ]);
  } catch {
    return <GameCenterClient gameId={gameId} />;
  }

  if (initialData === null) {
    notFound();
  }

  const fallback: Record<string, unknown> = {
    [gameDetailsKey(gameId)]: initialData,
  };
  if (initialPbp) {
    fallback[playByPlayKey(gameId)] = initialPbp;
  }

  return (
    <SWRConfig value={{ fallback }}>
      <GameCenterClient gameId={gameId} />
    </SWRConfig>
  );
}

export default function GameCenterRoute({ params }: GameRouteProps) {
  return (
    <DirectionalTransition>
      <main className="pt-5">
        <Suspense
          fallback={
            <ViewTransition exit="slide-down">
              <GameCenterFallback />
            </ViewTransition>
          }
        >
          <ViewTransition enter="slide-up" default="none">
            <GameCenterLoader params={params} />
          </ViewTransition>
        </Suspense>
      </main>
    </DirectionalTransition>
  );
}
