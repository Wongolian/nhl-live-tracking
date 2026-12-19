"use client";
import { useQueryValue } from "@/lib/use-query-value";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { orderGames } from "@/lib/slate";
import { GameHeroBanner } from "@/components/game/game-hero-banner";
import Link from "next/link";
import useSWR from "swr";
import { PinOff } from "lucide-react";
import { GoalClipDialog } from "@/components/game/goal-clip-dialog";

import { LocalDateTime } from "@/components/ui/local-date-time";

import { MatchSkeleton } from "@/components/ui/loading-skeletons";

import { gameDetailsKey, scoresKey } from "@/lib/cacheKeys";
import { useFavoriteTeam } from "@/lib/favorites";
import { jsonFetcher } from "@/lib/fetcher";
import { getGoalScorerName, getGoalTeamAbbrev } from "@/lib/game-helpers";
import {
  formatPeriodLabel,
  getGameStatusLabel,
  isGameLive,
  isGameUpcoming,
} from "@/lib/gameStatus";
import type {
  NhlGameDetailsPayload,
  NhlGoal,
  NhlScoreboardGame,
  NhlScoreboardResponse,
} from "@/lib/nhl";

const MAX_PINNED = 4;

const START_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

function parseNumericStat(val: number | string | undefined): number {
  if (typeof val === "number") return val;
  if (typeof val === "string") {
    const num = Number.parseFloat(val.replace("%", ""));
    return Number.isNaN(num) ? 0 : num;
  }
  return 0;
}

function MultiViewGameTile({
  game,
  onUnpin,
}: {
  game: NhlScoreboardGame;
  onUnpin: (id: number) => void;
}) {
  const live = isGameLive(game.gameState);
  const upcoming = isGameUpcoming(game);

  const { data, error, mutate } = useSWR<NhlGameDetailsPayload>(
    !upcoming ? gameDetailsKey(game.id) : null,
    jsonFetcher,
    {
      refreshInterval: live ? 15000 : 0,
      revalidateOnFocus: false,
      dedupingInterval: 15000,
      errorRetryCount: 1,
    },
  );

  const landing = data?.landing ?? null;
  const boxscore = data?.boxscore ?? null;
  const rightRail = data?.rightRail ?? null;

  const away = boxscore?.awayTeam ?? landing?.awayTeam ?? game.awayTeam;
  const home = boxscore?.homeTeam ?? landing?.homeTeam ?? game.homeTeam;
  const linescorePeriods =
    rightRail?.linescore?.byPeriod ??
    landing?.summary?.linescore?.byPeriod ??
    [];

  const statRows = useMemo(() => {
    const raw = rightRail?.teamGameStats ?? [];
    const wanted = new Set([
      "sog",
      "faceoffWinningPctg",
      "hits",
      "blockedShots",
    ]);
    const labels: Record<string, string> = {
      sog: "Shots",
      faceoffWinningPctg: "FO%",
      hits: "Hits",
      blockedShots: "Blocks",
    };
    const rows = raw
      .filter((s) => wanted.has(s.category))
      .map((s) => {
        const aVal = parseNumericStat(s.awayValue);
        const hVal = parseNumericStat(s.homeValue);
        const isPct = s.category === "faceoffWinningPctg";
        return {
          key: s.category,
          label: labels[s.category] ?? s.category,
          aNum: aVal,
          hNum: hVal,
          aText: isPct
            ? `${(aVal <= 1 ? aVal * 100 : aVal).toFixed(0)}%`
            : String(s.awayValue ?? 0),
          hText: isPct
            ? `${(hVal <= 1 ? hVal * 100 : hVal).toFixed(0)}%`
            : String(s.homeValue ?? 0),
        };
      });

    if (rows.length === 0 && (away.sog != null || home.sog != null)) {
      rows.push({
        key: "sog",
        label: "Shots",
        aNum: away.sog ?? 0,
        hNum: home.sog ?? 0,
        aText: String(away.sog ?? 0),
        hText: String(home.sog ?? 0),
      });
    }
    return rows;
  }, [rightRail?.teamGameStats, away.sog, home.sog]);

  const recentGoals = useMemo(() => {
    const fromLanding =
      landing?.summary?.scoring?.flatMap((p) =>
        (p.goals ?? []).map((g) => ({
          ...g,
          periodDescriptor: g.periodDescriptor ?? p.periodDescriptor,
        })),
      ) ?? [];
    const list = fromLanding.length > 0 ? fromLanding : (game.goals ?? []);
    return [...list].reverse().slice(0, 3);
  }, [landing?.summary?.scoring, game.goals]);

  return (
    <article className="monitor">
      <div className="monitor-tools">
        <Link prefetch={false} href={"/game/" + game.id}>
          {upcoming ? "Matchup preview" : "Game Center"} ↗
        </Link>
        <button
          onClick={() => onUnpin(game.id)}
          aria-label={"Unpin " + away.abbrev + " at " + home.abbrev}
        >
          <PinOff size={16} /> Unpin
        </button>
      </div>
      <GameHeroBanner
        compact
        source={game}
        awayTeam={away}
        homeTeam={home}
        isUpcoming={upcoming}
        showBroadcasts={upcoming}
        linescorePeriods={linescorePeriods}
      />
      {error && (
        <button className="p-2 text-xs" onClick={() => void mutate()}>
          Extra stats unavailable · Retry
        </button>
      )}
      {!upcoming && (
        <div className="monitor-stats">
          {statRows.map((row) => (
            <div key={row.key}>
              <span>{row.aText}</span>
              {row.label}
              <span>{row.hText}</span>
              <i
                style={{
                  width:
                    (row.aNum + row.hNum
                      ? (100 * row.aNum) / (row.aNum + row.hNum)
                      : 50) + "%",
                }}
              />
            </div>
          ))}
        </div>
      )}
      {recentGoals.map((goal, i) => (
        <div className="monitor-goal" key={goal.eventId ?? i}>
          <b>{getGoalTeamAbbrev(goal)}</b> {getGoalScorerName(goal)}
          <small>
            {formatPeriodLabel(goal.periodDescriptor, goal.period)} ·{" "}
            {goal.timeInPeriod}
          </small>
          <GoalClipDialog goal={goal} variant="circle" />
        </div>
      ))}
    </article>
  );
}
interface LeagueGoalItem {
  key: string;
  game: NhlScoreboardGame;
  goal: NhlGoal;
  teamAbbrev: string;
  scorer: string;
  periodLabel: string;
  sortWeight: number;
}

export function MultiViewClient() {
  const favoriteTeam = useFavoriteTeam();
  const params = useSearchParams();
  const raw = params.get("games");
  const manualPins = useMemo(
    () =>
      raw === null
        ? null
        : Array.from(new Set(raw.split(",").map(Number))).slice(0, MAX_PINNED),
    [raw],
  );
  const setManualPins = (ids: number[] | null) => {
    const url = new URL(window.location.href);
    if (ids === null) url.searchParams.delete("games");
    else url.searchParams.set("games", ids.join(","));
    window.history.replaceState(null, "", url);
  };
  const [layout, setLayout] = useQueryValue("layout", "Grid", v => v === "Stack");
  const [feedScope, setFeedScope] = useQueryValue("scope", "all", v => v === "pinned");

  const { data, isLoading, error, mutate } = useSWR<NhlScoreboardResponse>(
    scoresKey(null),
    jsonFetcher,
    {
      refreshInterval: (latest) => {
        const hasLive = (latest?.games ?? []).some((g) =>
          isGameLive(g.gameState),
        );
        return hasLive ? 15000 : 60000;
      },
      revalidateOnFocus: true,
    },
  );

  const sortedGames = useMemo(
    () => orderGames(data?.games ?? [], favoriteTeam),
    [data, favoriteTeam],
  );
  // Default to the first 4 live / top games on today's slate until the user customizes pins
  const activePinnedIds = useMemo(() => {
    const validIds = new Set(sortedGames.map((g) => g.id));
    if (manualPins !== null) {
      return manualPins.filter((id) => validIds.has(id));
    }
    return sortedGames.slice(0, MAX_PINNED).map((g) => g.id);
  }, [manualPins, sortedGames]);

  const pinnedSet = useMemo(() => new Set(activePinnedIds), [activePinnedIds]);
  const pinnedGames = useMemo(
    () =>
      activePinnedIds
        .map((id) => sortedGames.find((g) => g.id === id))
        .filter((g): g is NhlScoreboardGame => Boolean(g)),
    [activePinnedIds, sortedGames],
  );

  const togglePin = (gameId: number) => {
    const current = activePinnedIds;
    if (current.includes(gameId)) {
      setManualPins(current.filter((id) => id !== gameId));
    } else if (current.length < MAX_PINNED) {
      setManualPins([...current, gameId]);
    } else {
      // Replace oldest pinned tile if already at max 4
      setManualPins([...current.slice(1), gameId]);
    }
  };

  // Unified League-Wide Goal Feed across all games on the slate
  const leagueGoals = useMemo<LeagueGoalItem[]>(() => {
    const items: LeagueGoalItem[] = [];
    for (const game of sortedGames) {
      if (feedScope === "pinned" && !pinnedSet.has(game.id)) continue;
      const liveBonus = isGameLive(game.gameState) ? 1_000_000 : 0;
      (game.goals ?? []).forEach((goal, idx) => {
        const pNum = goal.periodDescriptor?.number ?? goal.period ?? 1;
        const periodLabel = formatPeriodLabel(
          goal.periodDescriptor,
          pNum,
          "short",
        );
        items.push({
          key: `${game.id}-${goal.eventId ?? idx}`,
          game,
          goal,
          teamAbbrev: getGoalTeamAbbrev(goal),
          scorer: getGoalScorerName(goal) ?? "Goal",
          periodLabel,
          sortWeight: liveBonus + pNum * 2000 + idx * 100,
        });
      });
    }
    return items.sort((a, b) => b.sortWeight - a.sortWeight).slice(0, 30);
  }, [sortedGames, feedScope, pinnedSet]);

  return (
    <div className="wrap studio wall">
      <div className="section-top">
        <h1>Multi-View</h1>
        <button onClick={() => setManualPins(null)}>Auto-select</button>
        <button onClick={() => setManualPins([])}>Clear pins</button>
        <div className="switch-row">
          {["Grid", "Stack"].map((v) => (
            <button
              key={v}
              aria-pressed={layout === v}
              onClick={() => setLayout(v)}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="pin-row">
        <b>{pinnedGames.length} / 4 pinned</b>
        {sortedGames.map((g) => (
          <button
            key={g.id}
            aria-pressed={pinnedSet.has(g.id)}
            onClick={() => togglePin(g.id)}
          >
            {g.awayTeam.abbrev} @ {g.homeTeam.abbrev}
            <small>
              {getGameStatusLabel(g) ?? (
                <LocalDateTime
                  iso={g.startTimeUTC}
                  options={START_TIME_OPTIONS}
                />
              )}
            </small>
          </button>
        ))}
      </div>
      {error && (
        <button onClick={() => void mutate()}>
          Scores unavailable · Retry
        </button>
      )}
      {isLoading && !data ? (
        <MatchSkeleton label="Loading games" />
      ) : (
        <div className="wall-layout">
          <div
            className="monitors"
            data-stack={layout === "Stack" || pinnedGames.length === 1}
          >
            {!pinnedGames.length && (
              <p>
                {sortedGames.length
                  ? "Select up to four matchups above."
                  : "No games today."}
              </p>
            )}
            {pinnedGames.map((game) => (
              <MultiViewGameTile
                key={game.id}
                game={game}
                onUnpin={togglePin}
              />
            ))}
          </div>
          <aside>
            <h2 className="division-title">Goal feed</h2>
            <div className="switch-row">
              <button
                aria-pressed={feedScope === "all"}
                onClick={() => setFeedScope("all")}
              >
                League
              </button>
              <button
                aria-pressed={feedScope === "pinned"}
                onClick={() => setFeedScope("pinned")}
              >
                Pinned
              </button>
            </div>
            {!leagueGoals.length && <p>No goals yet.</p>}
            {leagueGoals.map((item) => (
              <Link
                prefetch={false}
                key={item.key}
                href={"/game/" + item.game.id}
              >
                <b>
                  {item.teamAbbrev} · {item.scorer}
                </b>
                <small>
                  {item.periodLabel} {item.goal.timeInPeriod} /{" "}
                  {item.game.awayTeam.abbrev} {item.goal.awayScore} –{" "}
                  {item.goal.homeScore} {item.game.homeTeam.abbrev}
                </small>
              </Link>
            ))}
          </aside>
        </div>
      )}
    </div>
  );
}
