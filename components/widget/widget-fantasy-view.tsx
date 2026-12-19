"use client";
import { ListSkeleton } from "@/components/ui/loading-skeletons";
import { jersey } from "@/lib/jersey";

import { useMemo, useState } from "react";
import Link from "next/link";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import useSWR from "swr";
import type { WidgetSyncPayload } from "@/app/api/widget/sync/route";
import type {
  WatchlistTonightItem,
  WatchlistTonightResponse,
} from "@/app/api/watchlist/tonight/route";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LocalDateTime } from "@/components/ui/local-date-time";
import {
  calculateGoalieFantasyPoints,
  calculateSkaterFantasyPoints,
  DEFAULT_FANTASY_WEIGHTS,
} from "@/lib/fantasy-scoring";
import { jsonFetcher } from "@/lib/fetcher";
import { formatSavePct } from "@/lib/formatters";
import { isGameFinished, isGameLive, isGameUpcoming } from "@/lib/gameStatus";
import {
  useLeagueScoringProfile,
  useWatchlist,
  useWatchlistCategories,
} from "@/lib/watchlist";

type FantasyFilter = "all" | "live" | "final";

const TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

interface ActiveFantasyRow {
  item: WatchlistTonightItem;
  fpts: number;
  live: boolean;
  finished: boolean;
  upcoming: boolean;
}

export function WidgetFantasyView({
  onSelectGameId,
  synced: syncedProp,
  syncing: syncingProp,
}: {
  onSelectGameId: (gameId: number) => void;
  synced?: WidgetSyncPayload;
  syncing?: boolean;
}) {
  const watchlist = useWatchlist();
  const scoringProfile = useLeagueScoringProfile();
  const categories = useWatchlistCategories();
  const [filter, setFilter] = useState<FantasyFilter>("all");
  const [includeBench, setIncludeBench] = useState(false);

  const synced = syncedProp;
  const syncing = syncingProp;
  const effectiveWatchlist = useMemo(
    () => (synced?.updatedAt ? synced.watchlist : watchlist),
    [synced?.updatedAt, synced?.watchlist, watchlist],
  );
  const effectiveProfile = synced?.scoringProfile ?? scoringProfile;
  const effectiveCategories = useMemo(
    () => (synced?.categories?.length ? synced.categories : categories),
    [synced?.categories, categories],
  );

  const weights = effectiveProfile?.weights ?? DEFAULT_FANTASY_WEIGHTS;
  const idsCsv = useMemo(
    () =>
      effectiveWatchlist
        .map((p) => p.id)
        .sort()
        .join(","),
    [effectiveWatchlist],
  );

  const { data, isLoading, error, mutate } = useSWR<WatchlistTonightResponse>(
    idsCsv ? `/api/watchlist/tonight?ids=${encodeURIComponent(idsCsv)}` : null,
    jsonFetcher,
    {
      refreshInterval: (latest) => {
        const hasLive = (latest?.items ?? []).some(
          (i) => i.game && isGameLive(i.game.gameState),
        );
        return hasLive ? 20000 : 60000;
      },
      revalidateOnFocus: true,
    },
  );

  const slotById = useMemo(() => {
    const map = new Map<
      string,
      { lineupSlot?: string; slotGroup?: "active" | "bench" | "ir" }
    >();
    for (const p of effectiveWatchlist) {
      map.set(p.id, { lineupSlot: p.lineupSlot, slotGroup: p.slotGroup });
    }
    return map;
  }, [effectiveWatchlist]);

  const { activeRows, benchActiveCount } = useMemo<{
    activeRows: ActiveFantasyRow[];
    benchActiveCount: number;
  }>(() => {
    const raw = (data?.items ?? []).filter((i) => i.game != null);
    let benchCount = 0;
    const mapped: ActiveFantasyRow[] = [];

    for (const item of raw) {
      const slot = slotById.get(item.id);
      const isBenchOrIr =
        slot?.slotGroup === "bench" || slot?.slotGroup === "ir";
      if (isBenchOrIr) {
        benchCount += 1;
        if (!includeBench) continue;
      }

      const g = item.game!;
      const live = isGameLive(g.gameState);
      const finished = isGameFinished(g.gameState);
      const upcoming = isGameUpcoming(g.gameState);

      let fpts = 0;
      if (item.skaterTonight) {
        fpts = calculateSkaterFantasyPoints(
          item.skaterTonight,
          item.position,
          weights,
        );
      } else if (item.goalieTonight) {
        fpts = calculateGoalieFantasyPoints(item.goalieTonight, weights);
      }

      mapped.push({ item, fpts, live, finished, upcoming });
    }

    // Live first -> highest FPTS -> finished -> upcoming
    mapped.sort((a, b) => {
      if (a.live !== b.live) return a.live ? -1 : 1;
      if (a.upcoming !== b.upcoming) return a.upcoming ? 1 : -1;
      return b.fpts - a.fpts;
    });

    return { activeRows: mapped, benchActiveCount: benchCount };
  }, [data?.items, weights, slotById, includeBench]);

  const totals = useMemo(() => {
    let fpts = 0;
    let goals = 0;
    let assists = 0;
    let points = 0;
    let ppp = 0;
    let sog = 0;
    let hits = 0;
    let blocks = 0;
    let saves = 0;
    let shotsAgainst = 0;
    let hasGoalies = false;
    let liveCount = 0;
    let finalCount = 0;

    for (const row of activeRows) {
      fpts += row.fpts;
      if (row.live) liveCount += 1;
      if (row.finished) finalCount += 1;
      const st = row.item.skaterTonight;
      if (st) {
        goals += st.goals;
        assists += st.assists;
        points += st.points;
        ppp += st.ppp;
        sog += st.sog;
        hits += st.hits;
        blocks += st.blockedShots;
      }
      const gt = row.item.goalieTonight;
      if (gt) {
        hasGoalies = true;
        saves += gt.saves;
        shotsAgainst += gt.shotsAgainst;
      }
    }

    return {
      fpts: Math.round(fpts * 10) / 10,
      goals,
      assists,
      points,
      ppp,
      sog,
      hits,
      blocks,
      saves,
      shotsAgainst,
      hasGoalies,
      liveCount,
      finalCount,
    };
  }, [activeRows]);

  const visibleRows = useMemo(() => {
    return activeRows.filter((r) => {
      if (filter === "live") return r.live;
      if (filter === "final") return r.finished;
      return true;
    });
  }, [activeRows, filter]);

  if (error && !data)
    return (
      <button className="idle" onClick={() => void mutate()}>
        Roster unavailable · Retry
      </button>
    );
  if ((isLoading && !data) || (syncing && !effectiveWatchlist.length))
    return <ListSkeleton label="Loading lineup" rows={3} />;
  if (!effectiveWatchlist.length)
    return (
      <div className="idle">
        No players on this device
        <Link prefetch={false} href="/fantasy">
          Build a watchlist →
        </Link>
      </div>
    );
  return (
    <section className="roster">
      <aside>
        <h2>{effectiveProfile?.leagueName ?? "My lineup"}</h2>
        {(error || Boolean(data?.missingIds?.length)) && (
          <button onClick={() => void mutate()}>
            Incomplete lineup · Retry
          </button>
        )}
        <strong>
          {totals.fpts.toFixed(1)} <small>FPTS</small>
        </strong>
        <p>
          {activeRows.length} playing · {totals.liveCount} live ·{" "}
          {totals.finalCount} final
        </p>
        <p>
          {totals.goals} G / {totals.assists} A / {totals.ppp} PPP /{" "}
          {totals.sog} SOG
        </p>
        <p>
          {totals.hits} HIT / {totals.blocks} BLK{" "}
          {totals.hasGoalies && " / " + totals.saves + " SV"}
        </p>
        {effectiveProfile?.rank && (
          <p>
            Rank #{effectiveProfile.rank} · {effectiveProfile.seasonPoints}{" "}
            season points
          </p>
        )}
        <nav>
          {(["all", "live", "final"] as const).map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </nav>
        {benchActiveCount > 0 && (
          <button
            aria-pressed={includeBench}
            onClick={() => setIncludeBench(!includeBench)}
          >
            Bench + IR ({benchActiveCount})
          </button>
        )}
      </aside>
      <div className="lineup">
        {!visibleRows.length && (
          <p className="idle">No players in action for this filter</p>
        )}
        {visibleRows.map(({ item, fpts, live, upcoming }) => {
          const g = item.game!;
          const st = item.skaterTonight;
          const gt = item.goalieTonight;
          const statChips: {
            label: string;
            value: string | number;
            highlight?: boolean;
          }[] = [];
          if (st) {
            const allSkaterChips: Record<
              string,
              { label: string; value: number; highlight?: boolean }
            > = {
              goals: { label: "G", value: st.goals, highlight: st.goals > 0 },
              assists: {
                label: "A",
                value: st.assists,
                highlight: st.assists > 0,
              },
              points: {
                label: "P",
                value: st.points,
                highlight: st.points > 0,
              },
              ppp: { label: "PPP", value: st.ppp, highlight: st.ppp > 0 },
              shg: { label: "SHG", value: st.shg, highlight: st.shg > 0 },
              gwg: { label: "GWG", value: st.gwg, highlight: st.gwg > 0 },
              sog: { label: "SOG", value: st.sog },
              hits: { label: "HIT", value: st.hits },
              blockedShots: { label: "BLK", value: st.blockedShots },
              plusMinus: { label: "+/-", value: st.plusMinus },
              pim: { label: "PIM", value: st.pim },
            };
            const pickedKeys =
              effectiveCategories.length > 0
                ? effectiveCategories.slice(0, 6)
                : ([
                    "goals",
                    "assists",
                    "ppp",
                    "sog",
                    "hits",
                    "blockedShots",
                  ] as const);
            for (const k of pickedKeys) {
              const entry = allSkaterChips[k];
              if (entry) statChips.push(entry);
            }
          } else if (gt) {
            statChips.push(
              { label: "SV/SA", value: `${gt.saves}/${gt.shotsAgainst}` },
              {
                label: "SV%",
                value: formatSavePct(gt.savePctg),
                highlight: (gt.savePctg ?? 0) >= 0.92,
              },
              { label: "GA", value: gt.goalsAgainst },
            );
            if (gt.decision) {
              statChips.push({
                label: "DEC",
                value: gt.decision,
                highlight: gt.decision.toUpperCase() === "W",
              });
            }
          }

          return (
            <button
              key={item.id}
              style={jersey(item.teamAbbrev)}
              onClick={() => onSelectGameId(g.gameId)}
              data-live={live}
            >
              {visibleRows.length === 1 && (
                <div className="opponent-crest">
                  <TeamLogoBadge abbrev={g.opponentAbbrev} />
                </div>
              )}
              <Avatar className="size-11">
                <AvatarImage src={item.headshot ?? undefined} alt="" />
                <AvatarFallback>{item.teamAbbrev}</AvatarFallback>
              </Avatar>
              <span>
                {item.name}
                <small>
                  {item.teamAbbrev} {g.isHome ? "vs" : "@"} {g.opponentAbbrev} ·{" "}
                  {upcoming ? (
                    <LocalDateTime
                      iso={g.startTimeUTC}
                      options={TIME_OPTIONS}
                    />
                  ) : (
                    g.statusLabel
                  )}
                </small>
              </span>
              <b>
                {fpts.toFixed(1)}
                {visibleRows.length === 1 && " FPTS"}
              </b>
              <small>
                {statChips.map((c) => c.value + " " + c.label).join("  /  ")}
              </small>
            </button>
          );
        })}
      </div>
    </section>
  );
}
