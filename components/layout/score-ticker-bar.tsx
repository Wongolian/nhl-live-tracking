"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import useSWR from "swr";
import { CompactCalendar } from "@/components/ui/calendar";
import { LocalDateTime } from "@/components/ui/local-date-time";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { scoresKey } from "@/lib/cacheKeys";
import { useFavoriteTeam } from "@/lib/favorites";
import { jsonFetcher } from "@/lib/fetcher";
import { getBroadcastSummary, getLiveSituationBadge } from "@/lib/game-helpers";
import {
  getGameStatusLabel,
  isGameLive,
  isGameUpcoming,
} from "@/lib/gameStatus";
import type { NhlScoreboardResponse, NhlTeamSummary } from "@/lib/nhl";
import { orderGames } from "@/lib/slate";
import { getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";

export const CLOSE_QUICK_VIEW_EVENT = "nhl-close-quick-view";

export function ScoreTickerSkeleton() {
  return <Skeleton className="h-17" />;
}

export function ScoreTickerBar() {
  const router = useRouter();
  const track = useRef<HTMLDivElement>(null);
  const [open, show] = useState(false);
  const dark = useIsDarkTheme();
  const favorite = useFavoriteTeam();
  const { data, error } = useSWR<NhlScoreboardResponse>(
    scoresKey(null),
    jsonFetcher,
    {
      refreshInterval: (d) => (d?.games?.some(isGameLive) ? 15000 : 60000),
    },
  );
  function scroll(direction: number) {
    track.current?.scrollBy({
      left: direction * Math.max(track.current.clientWidth * 0.8, 215),
      behavior: "smooth",
    });
  }
  function pick(day?: string) {
    show(false);
    router.push(day ? "/?date=" + day : "/");
  }
  function club(team: NhlTeamSummary) {
    return (
      <span>
        <Image
          unoptimized
          width={27}
          height={27}
          src={getTeamLogoUrl(team.abbrev, dark ? "dark" : "light")}
          alt=""
        />
        {team.abbrev}
      </span>
    );
  }
  if (!data && !error) return <ScoreTickerSkeleton />;
  const games = orderGames(data?.games ?? [], favorite);
  return (
    <nav className="ticker" aria-label="Today's games">
      <div className="wrap">
        <Popover open={open} onOpenChange={show}>
          <PopoverTrigger
            aria-label="Choose scoreboard date"
            className="flex flex-col items-center gap-1 text-xs"
          >
            <CalendarDays size={18} />
            {data?.currentDate?.slice(-2)}
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-3">
            <CompactCalendar
              selectedIsoDate={data?.currentDate}
              onSelectDate={pick}
              onJumpToday={() => pick()}
            />
          </PopoverContent>
        </Popover>
        <button aria-label="Scroll ticker left" onClick={() => scroll(-1)}>
          <ChevronLeft size={16} />
        </button>
        <div className="games no-scrollbar" ref={track}>
          {!games.length && (error ? "Scores unavailable" : "No games today")}
          {games.map((g) => {
            const upcoming = isGameUpcoming(g);
            return (
              <Link key={g.id} href={"/game/" + g.id} prefetch={false}>
                {club(g.awayTeam)}
                <b data-live={isGameLive(g)}>
                  {upcoming ? (
                    <LocalDateTime
                      iso={g.startTimeUTC}
                      options={{ hour: "numeric", minute: "2-digit" }}
                      fallback="TBD"
                    />
                  ) : (
                    <>
                      {g.awayTeam.score ?? 0} &ndash; {g.homeTeam.score ?? 0}
                    </>
                  )}
                  <small className="max-w-24 truncate">
                    {upcoming
                      ? getBroadcastSummary(g.tvBroadcasts)
                      : [getGameStatusLabel(g), getLiveSituationBadge(g)]
                          .filter(Boolean)
                          .join(" ")}
                  </small>
                </b>
                {club(g.homeTeam)}
              </Link>
            );
          })}
        </div>
        <button aria-label="Scroll ticker right" onClick={() => scroll(1)}>
          <ChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
}
