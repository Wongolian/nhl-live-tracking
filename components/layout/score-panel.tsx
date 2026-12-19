"use client";
import { ListSkeleton } from "@/components/ui/loading-skeletons";
import useSWR from "swr";
import Link from "next/link";
import { scoresKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import type { NhlScoreboardResponse } from "@/lib/nhl";
import {
  isGameLive,
  isGameUpcoming,
  getGameStatusLabel,
} from "@/lib/gameStatus";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { useFavoriteTeam } from "@/lib/favorites";
import { orderGames } from "@/lib/slate";
import { jersey } from "@/lib/jersey";
export function ScorePanel({ close }: { close: () => void }) {
  const favorite = useFavoriteTeam();
  const { data, error } = useSWR<NhlScoreboardResponse>(
    scoresKey(null),
    jsonFetcher,
    { refreshInterval: (d) => (d?.games.some(isGameLive) ? 15000 : 60000) },
  );
  return (
    <nav className="ot-today" aria-label="Today’s games">
      {error && <p role="alert">Scores unavailable. Try again later.</p>}
      {!data && !error && <ListSkeleton label="Loading games" rows={4} />}
      {data && !data.games.length && <p>No games today</p>}
      {orderGames(data?.games ?? [], favorite).map((g) => (
        <Link
          key={g.id}
          onClick={close}
          prefetch={false}
          href={"/game/" + g.id}
        >
          {[g.awayTeam, g.homeTeam].map((t) => (
            <span key={t.abbrev} style={jersey(t.abbrev)}>
              <TeamLogoBadge abbrev={t.abbrev} size="sm" />
              {t.abbrev}
              <b>{t.score}</b>
            </span>
          ))}
          <small>
            {isGameUpcoming(g) ? (
              <LocalDateTime
                iso={g.startTimeUTC}
                options={{ hour: "numeric", minute: "2-digit" }}
              />
            ) : (
              getGameStatusLabel(g)
            )}
          </small>
        </Link>
      ))}
      <Link onClick={close} href="/">
        Full schedule →
      </Link>
    </nav>
  );
}
