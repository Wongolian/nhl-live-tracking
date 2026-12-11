"use client";

import { useMemo } from "react";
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
import { useWatchlist } from "@/lib/watchlist";

export function WatchlistTonightStrip() {
  const watchlist = useWatchlist();
  const idsCsv = useMemo(
    () => watchlist.map((p) => p.id).join(","),
    [watchlist]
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

  if (watchlist.length === 0 || playingTonight.length === 0) return null;

  return (
    <Card className="p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
          <Star className="size-3.5 fill-amber-400 text-amber-500" />
          <span>Watched Players Tonight</span>
          <Badge variant="secondary" className="h-4 px-1.5 text-[10px] tabular-nums">
            {playingTonight.length}
          </Badge>
        </div>
        <Link
          href="/watchlist"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
        >
          Full Watchlist
          <ArrowRight className="size-3" />
        </Link>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-0.5">
        {playingTonight.map((item) => {
          const g = item.game!;
          const live = isGameLive(g.gameState);
          const statText = item.skaterTonight
            ? `${item.skaterTonight.goals}G ${item.skaterTonight.assists}A (${item.skaterTonight.sog} SOG)`
            : item.goalieTonight
              ? `${item.goalieTonight.saves}/${item.goalieTonight.shotsAgainst} (${formatSavePct(item.goalieTonight.savePctg)})`
              : `${g.isHome ? "vs" : "@"} ${g.opponentAbbrev}`;

          return (
            <Link
              key={item.id}
              href={`/game/${g.gameId}`}
              className="flex shrink-0 items-center gap-2 rounded-lg border border-border bg-muted/30 px-2.5 py-1.5 text-xs transition-colors hover:border-primary/40 hover:bg-muted/60"
            >
              <Avatar className="size-7 shrink-0">
                <AvatarImage
                  src={item.headshot ?? undefined}
                  alt={item.name}
                  className="object-cover"
                />
                <AvatarFallback className="text-[10px]">
                  {item.teamAbbrev ?? "NHL"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="flex items-center gap-1 font-semibold text-foreground">
                  {live && (
                    <span className="size-1.5 rounded-full bg-live animate-pulse" />
                  )}
                  <span className="max-w-[120px] truncate">{item.name}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {item.teamAbbrev}
                  </span>
                </div>
                <div className="text-[11px] font-medium text-primary tabular-nums">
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
