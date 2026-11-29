import { Suspense } from "react";
import { notFound } from "next/navigation";
import { SWRConfig } from "swr";
import { Card, Skeleton } from "@heroui/react";
import NavbarTop from "../../../components/common/NavbarTop";
import { GAME_ID_REGEX, gameDetailsKey } from "../../../lib/cacheKeys";
import { fetchNhlGameDetails } from "../../../lib/nhl";
import GamePreviewPage from "./GamePreviewPage";

export async function generateMetadata({ params }) {
  const { gameId } = await params;

  if (!GAME_ID_REGEX.test(String(gameId))) {
    return {
      title: "Game Not Found — NHL Live Scoreboard",
    };
  }

  try {
    const data = await fetchNhlGameDetails(gameId);
    const away = data?.boxscore?.awayTeam ?? data?.landing?.awayTeam;
    const home = data?.boxscore?.homeTeam ?? data?.landing?.homeTeam;

    if (away?.abbrev && home?.abbrev) {
      const awayName = away.commonName?.default ?? away.abbrev;
      const homeName = home.commonName?.default ?? home.abbrev;
      return {
        title: `${away.abbrev} @ ${home.abbrev} — NHL Live Scoreboard`,
        description: `${awayName} at ${homeName} matchup preview, stats, boxscore, and scoring summary.`,
      };
    }
  } catch {
    // Fall back to default route metadata
  }

  return {
    title: "Game Center — NHL Live Scoreboard",
    description:
      "NHL game preview, matchup leaders, boxscore, and scoring summary",
  };
}

function PreviewFallback() {
  return (
    <div className="mx-auto max-w-7xl space-y-4 px-3 sm:px-5 lg:px-6 py-6">
      <Card>
        <Card.Content>
          <Skeleton className="h-24 w-full rounded-xl" />
        </Card.Content>
      </Card>
      <div className="grid grid-cols-1 lg:grid-cols-[1.65fr_1fr] gap-4">
        <Card>
          <Card.Content className="gap-3">
            <Skeleton className="h-6 w-40 rounded-md" />
            <Skeleton className="h-72 w-full rounded-xl" />
          </Card.Content>
        </Card>
        <Card>
          <Card.Content className="gap-3">
            <Skeleton className="h-6 w-32 rounded-md" />
            <Skeleton className="h-72 w-full rounded-xl" />
          </Card.Content>
        </Card>
      </div>
    </div>
  );
}

async function GamePreviewLoader({ params }) {
  const { gameId } = await params;

  if (!GAME_ID_REGEX.test(String(gameId))) {
    notFound();
  }

  let initialData = null;
  try {
    initialData = await fetchNhlGameDetails(gameId);
  } catch {
    // Let client SWR retry if upstream had a transient error
    return <GamePreviewPage gameId={gameId} />;
  }

  if (initialData === null) {
    notFound();
  }

  return (
    <SWRConfig value={{ fallback: { [gameDetailsKey(gameId)]: initialData } }}>
      <GamePreviewPage gameId={gameId} />
    </SWRConfig>
  );
}

export default function Page({ params }) {
  return (
    <div className="min-h-screen bg-background text-foreground pb-10">
      <NavbarTop />
      <main className="pt-4">
        <Suspense fallback={<PreviewFallback />}>
          <GamePreviewLoader params={params} />
        </Suspense>
      </main>
    </div>
  );
}
