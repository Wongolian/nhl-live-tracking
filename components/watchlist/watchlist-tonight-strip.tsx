"use client";

import { useMemo } from "react";
import Link from "next/link";
import useSWR from "swr";
import { ArrowRight, Trophy } from "lucide-react";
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

export function WatchlistTonightStrip() {
  const isDark = useIsDarkTheme();
  const watchlist = useWatchlist();
  const activeFantasy = useMemo(
    () => watchlist.filter((p) => p.slotGroup === "active"),
    [watchlist]
  );
  const idsCsv = useMemo(
    () =>
      activeFantasy
        .map((p) => p.id)
        .sort()
        .join(","),
    [activeFantasy]
  );

  const { data } = useSWR<WatchlistTonightResponse>(
    idsCsv ? `/api/watchlist/tonight?ids=${encodeURIComponent(idsCsv)}` : null,
    jsonFetcher,
    {
      refreshInterval: (latest) => {
        const hasLive = (latest?.items ?? []).some(
          (i) => i.game && isGameLive(i.game.gameState)
        );
        return hasLive ? 20000 : 60000;
      },
      revalidateOnFocus: false,
    }
  );

  const playingTonight = useMemo(
    () => (data?.items ?? []).filter((i) => i.game != null),
    [data?.items]
  );

  if (activeFantasy.length === 0 || playingTonight.length === 0) return null;

  return (
    <Card className="rounded-2xl p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-foreground">
          <Trophy className="size-3.5 text-amber-500" />
          <span>Active Fantasy Tonight</span>
          <Badge variant="secondary" className="h-4 px-1.5 text-[0.625rem] tabular-nums">
            {playingTonight.length}
          </Badge>
        </div>
        <Link
          href="/fantasy"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          Fantasy Hub
          <ArrowRight className="size-3" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {playingTonight.map((item) => {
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
              className="flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-muted/30 px-3 py-2 text-xs transition-colors hover:border-primary/40 hover:bg-muted/60"
            >
              <Avatar
                className="size-9 shrink-0 border"
                style={teamColor ? { borderColor: teamColor } : undefined}
              >
                <AvatarImage
                  src={item.headshot ?? undefined}
                  alt={item.name}
                  className="object-cover"
                />
                <AvatarFallback className="text-[0.625rem]">
                  {item.teamAbbrev ?? "NHL"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  {live && (
                    <span className="size-1.5 shrink-0 rounded-full bg-live animate-pulse" />
                  )}
                  <span className="truncate">{item.name}</span>
                  <span className="shrink-0 text-[0.625rem] text-muted-foreground">
                    {item.teamAbbrev}
                  </span>
                </div>
                <div className="truncate text-[0.6875rem] font-medium text-primary tabular-nums">
                  {statText}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}
