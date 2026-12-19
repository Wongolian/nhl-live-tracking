"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { ArrowRight, Star } from "lucide-react";
import type { WatchlistTonightResponse } from "@/app/api/watchlist/tonight/route";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { jsonFetcher } from "@/lib/fetcher";
import { formatSavePct } from "@/lib/formatters";
import { isGameLive } from "@/lib/gameStatus";
import { getTeamBarColor } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { useWatchlist } from "@/lib/watchlist";

const PREVIEW_COUNT = 5;

export function WatchlistTonightStrip() {
  const [expanded, setExpanded] = useState(false);
  const isDark = useIsDarkTheme();
  const watchlist = useWatchlist();
  const idsCsv = useMemo(
    () =>
      watchlist
        .map((p) => p.id)
        .sort()
        .join(","),
    [watchlist],
  );

  const { data, error, mutate } = useSWR<WatchlistTonightResponse>(
    idsCsv ? `/api/watchlist/tonight?ids=${encodeURIComponent(idsCsv)}` : null,
    jsonFetcher,
    {
      refreshInterval: (latest) => {
        const hasLive = (latest?.items ?? []).some(
          (i) => i.game && isGameLive(i.game.gameState),
        );
        return hasLive ? 20000 : 60000;
      },
      revalidateOnFocus: false,
    },
  );

  const playingTonight = useMemo(
    () => (data?.items ?? []).filter((i) => i.game != null),
    [data?.items],
  );

  const incomplete = Boolean(error || data?.missingIds?.length);
  if (!watchlist.length || (!playingTonight.length && !incomplete)) return null;

  return (
    <Card className="min-w-0 overflow-hidden">
      <h3 className="flex items-center gap-2 px-4 pt-4 pb-2 text-base font-bold tracking-tight">
        <Star
          aria-hidden="true"
          className="size-4 shrink-0 fill-amber-400 text-amber-500"
        />
        Watched Players Tonight
        <Badge variant="secondary" className="ml-auto text-xs tabular-nums">
          {playingTonight.length}
        </Badge>
      </h3>
      {incomplete && (
        <p role="status" className="px-4 py-2 text-xs">
          Some player updates are unavailable.{" "}
          <button
            className="text-primary underline"
            onClick={() => void mutate()}
          >
            Retry
          </button>
        </p>
      )}
      <div className="divide-y divide-border">
        {(expanded
          ? playingTonight
          : playingTonight.slice(0, PREVIEW_COUNT)
        ).map((item) => {
          const g = item.game!;
          const live = isGameLive(g.gameState);
          const teamColor = item.teamAbbrev
            ? getTeamBarColor(item.teamAbbrev, isDark, "#334155")
            : undefined;
          const statText = item.skaterTonight
            ? `${item.skaterTonight.goals}G ${item.skaterTonight.assists}A (${item.skaterTonight.sog} SOG)`
            : item.goalieTonight
              ? `${item.goalieTonight.saves}/${item.goalieTonight.shotsAgainst} (${formatSavePct(item.goalieTonight.savePctg)})`
              : `${g.isHome ? "vs" : "@"} ${g.opponentAbbrev}`;

          return (
            <Link
              key={item.id}
              href={`/game/${g.gameId}`}
              prefetch={false}
              className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <Avatar
                className="size-9 shrink-0 border"
                style={teamColor ? { borderColor: teamColor } : undefined}
              >
                <AvatarImage
                  src={item.headshot ?? undefined}
                  alt=""
                  className="object-cover"
                />
                <AvatarFallback className="text-[0.625rem]">
                  {item.teamAbbrev ?? "NHL"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 font-semibold text-foreground">
                  {live && (
                    <span className="size-1.5 shrink-0 rounded-full bg-live motion-safe:animate-pulse">
                      <span className="sr-only">Live</span>
                    </span>
                  )}
                  <span className="truncate">{item.name}</span>
                  <span className="text-[0.625rem] text-muted-foreground">
                    {item.teamAbbrev}
                  </span>
                </div>
                <div className="text-[0.6875rem] font-medium text-primary tabular-nums">
                  {statText}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-3 border-t px-4 py-3 text-xs font-semibold text-primary">
        {playingTonight.length > PREVIEW_COUNT && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            className="hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {expanded ? "Show fewer" : "Show all " + playingTonight.length}
          </button>
        )}
        <Link
          href="/fantasy"
          className="ml-auto inline-flex items-center gap-1 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          Fantasy Hub <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
      </div>
    </Card>
  );
}
