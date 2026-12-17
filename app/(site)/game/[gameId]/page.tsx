import { Suspense, ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SWRConfig } from "swr";
import { GameCenterClient } from "@/components/game/game-center-client";
import { GameCenterFallback } from "@/components/game/game-center-fallback";
import { DirectionalTransition } from "@/components/ui/view-transition-wrappers";
import { GAME_ID_REGEX, gameDetailsKey } from "@/lib/cacheKeys";
import { fetchNhlGameDetails } from "@/lib/nhl";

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

async function GameCenterLoader({ params }: GameRouteProps) {
  const { gameId } = await params;

  if (!GAME_ID_REGEX.test(gameId)) {
    notFound();
  }

  let initialData = null;
  try {
    initialData = await fetchNhlGameDetails(gameId);
  } catch {
    return <GameCenterClient gameId={gameId} />;
  }

  if (initialData === null) {
    notFound();
  }

  const fallback: Record<string, unknown> = {
    [gameDetailsKey(gameId)]: initialData,
  };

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
