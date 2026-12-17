"use client";
import { jersey } from "@/lib/jersey";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Star } from "lucide-react";
import useSWR from "swr";
import Image from "next/image";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { NhlRinkSvg } from "@/components/game/nhl-rink-svg";
import { Card } from "@/components/ui/card";
import { gameDetailsKey, playByPlayKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import {
  getGoalScorerName,
  getGoalTeamAbbrev,
  getTeamSituationTag,
} from "@/lib/game-helpers";
import {
  formatPeriodLabel,
  getGameStatusLabel,
  isGameLive,
  isGameUpcoming,
} from "@/lib/gameStatus";
import { normalizeRinkCoordinates } from "@/lib/goal-replay-utils";
import type {
  NhlGameDetailsPayload,
  NhlGoal,
  NhlPlayByPlayResponse,
  NhlRosterSpot,
  NhlScoreboardGame,
} from "@/lib/nhl";
import {
  getDistinctTeamBarColors,
  getTeamByAbbrev,
  getTeamLogoUrl,
} from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { SpotlightBroadcastTicker } from "./spotlight-broadcast-ticker";

const SPOTLIGHT_CYCLE_MS = 25_000;

const STAT_META: Record<string, string> = {
  sog: "Shots on Goal",
  faceoffWinningPctg: "Faceoff %",
  powerPlay: "Power Play",
  hits: "Hits",
  blockedShots: "Blocked Shots",
  pim: "Penalty Minutes",
};

const KEY_PLAY_TYPES = new Set([
  "shot-on-goal",
  "penalty",
  "hit",
  "blocked-shot",
]);

function parseStatVal(val: number | string | undefined): number {
  if (typeof val === "number") return val;
  if (typeof val === "string") {
    const n = Number.parseFloat(val);
    return Number.isNaN(n) ? 0 : n;
  }
  return 0;
}

function formatStatDisplay(
  category: string,
  val: number | string | undefined,
): string {
  if (val == null) return "—";
  if (category === "faceoffWinningPctg" && typeof val === "number") {
    const pct = val <= 1 ? val * 100 : val;
    return `${pct.toFixed(1)}%`;
  }
  return String(val);
}

function spotName(spot?: NhlRosterSpot): string {
  if (!spot) return "";
  return `${spot.firstName?.default ?? ""} ${spot.lastName?.default ?? ""}`.trim();
}

export function WidgetSpotlightView({
  games,
  favoriteTeam,
  onOpenFullModal,
  paused,
}: {
  paused: boolean;
  games: NhlScoreboardGame[];
  favoriteTeam: string | null;
  onOpenFullModal: (game: NhlScoreboardGame) => void;
}) {
  const isDark = useIsDarkTheme();
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const liveGames = useMemo(() => games.filter((g) => isGameLive(g)), [games]);
  const pool = useMemo(
    () => (liveGames.length > 0 ? liveGames : games),
    [liveGames, games],
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [manualGameId, setManualGameId] = useState<number | null>(null);
  const [autoCycle, setAutoCycle] = useState(
    () =>
      liveGames.length > 1 &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    if (paused || !autoCycle || pool.length <= 1) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setManualGameId(null);
      setActiveIndex((prev) => (prev + 1) % pool.length);
    }, SPOTLIGHT_CYCLE_MS);
    return () => window.clearInterval(id);
  }, [autoCycle, pool.length, paused]);

  const safeIndex = pool.length > 0 ? activeIndex % pool.length : 0;
  const manualGame = useMemo(
    () =>
      manualGameId != null
        ? (games.find((g) => g.id === manualGameId) ?? null)
        : null,
    [games, manualGameId],
  );
  const activeGame = manualGame ?? pool[safeIndex] ?? null;

  const { data: details, error } = useSWR<NhlGameDetailsPayload>(
    activeGame ? gameDetailsKey(activeGame.id) : null,
    jsonFetcher,
    {
      revalidateOnFocus: true,
      refreshInterval: activeGame && isGameLive(activeGame) ? 15000 : 0,
    },
  );

  const activeIsUpcoming = activeGame ? isGameUpcoming(activeGame) : true;
  const { data: playByPlay } = useSWR<NhlPlayByPlayResponse>(
    activeGame && !activeIsUpcoming ? playByPlayKey(activeGame.id) : null,
    jsonFetcher,
    {
      revalidateOnFocus: false,
      refreshInterval: activeGame && isGameLive(activeGame) ? 15000 : 0,
    },
  );

  // Reverse-chronological goals so most recent goals always appear at top
  const recentGoals = useMemo(() => {
    const periods = details?.landing?.summary?.scoring ?? [];
    const flat: {
      goal: NhlGoal;
      periodLabel: string;
    }[] = [];
    for (const p of periods) {
      const label = formatPeriodLabel(p.periodDescriptor, 1, "short");
      for (const g of p.goals ?? []) {
        flat.push({ goal: g, periodLabel: label });
      }
    }
    return flat.reverse();
  }, [details?.landing?.summary?.scoring]);

  // Recent key plays fallback for 0-0 games
  const recentPlays = useMemo(() => {
    if (!playByPlay?.plays?.length) return [];
    const rosterMap = new Map<number, NhlRosterSpot>();
    for (const spot of playByPlay.rosterSpots ?? []) {
      rosterMap.set(spot.playerId, spot);
    }

    const items: {
      id: number;
      teamAbbrev: string;
      title: string;
      detail: string;
      clock: string;
    }[] = [];

    for (let i = playByPlay.plays.length - 1; i >= 0 && items.length < 5; i--) {
      const p = playByPlay.plays[i];
      if (!KEY_PLAY_TYPES.has(p.typeDescKey)) continue;
      const d = p.details;
      const ownerId = d?.eventOwnerTeamId;
      const teamAbbrev =
        ownerId === playByPlay.awayTeam.id
          ? playByPlay.awayTeam.abbrev
          : ownerId === playByPlay.homeTeam.id
            ? playByPlay.homeTeam.abbrev
            : "";
      const pLabel = formatPeriodLabel(p.periodDescriptor, 1, "short");
      const clock =
        `${pLabel} ${p.timeRemaining ?? p.timeInPeriod ?? ""}`.trim();

      let title = p.typeDescKey.replaceAll("-", " ");
      title = title.replace(/\b\w/g, (ch) => ch.toUpperCase());
      let detail = "";

      if (p.typeDescKey === "shot-on-goal") {
        const shooter = spotName(
          d?.shootingPlayerId ? rosterMap.get(d.shootingPlayerId) : undefined,
        );
        detail = shooter
          ? `${shooter}${d?.shotType ? ` (${d.shotType.replaceAll("-", " ")})` : ""}`
          : "Shot on goal";
      } else if (p.typeDescKey === "penalty") {
        const offender = spotName(
          d?.committedByPlayerId
            ? rosterMap.get(d.committedByPlayerId)
            : undefined,
        );
        detail = [offender, d?.descKey?.replaceAll("-", " ")]
          .filter(Boolean)
          .join(" — ");
      } else if (p.typeDescKey === "hit") {
        const hitter = spotName(
          d?.hittingPlayerId ? rosterMap.get(d.hittingPlayerId) : undefined,
        );
        const hittee = spotName(
          d?.hitteePlayerId ? rosterMap.get(d.hitteePlayerId) : undefined,
        );
        detail =
          hitter && hittee ? `${hitter} on ${hittee}` : hitter || "Body check";
      } else if (p.typeDescKey === "blocked-shot") {
        const blocker = spotName(
          d?.blockingPlayerId ? rosterMap.get(d.blockingPlayerId) : undefined,
        );
        detail = blocker ? `Blocked by ${blocker}` : "Blocked shot";
      }

      items.push({ id: p.eventId, teamAbbrev, title, detail, clock });
    }
    return items;
  }, [playByPlay]);

  // Compact rink shot markers (SOG + Goals)
  const shotMarkers = useMemo(() => {
    const plays = playByPlay?.plays ?? [];
    const awayId = playByPlay?.awayTeam?.id;
    const markers: {
      id: number;
      x: number;
      y: number;
      isAway: boolean;
      isGoal: boolean;
    }[] = [];

    for (const play of plays) {
      if (play.typeDescKey !== "goal" && play.typeDescKey !== "shot-on-goal") {
        continue;
      }
      const xRaw = play.details?.xCoord;
      const yRaw = play.details?.yCoord;
      if (typeof xRaw !== "number" || typeof yRaw !== "number") continue;
      const pt = normalizeRinkCoordinates(xRaw, yRaw, false);
      markers.push({
        id: play.eventId,
        x: pt.x,
        y: pt.y,
        isAway: play.details?.eventOwnerTeamId === awayId,
        isGoal: play.typeDescKey === "goal",
      });
    }
    return markers;
  }, [playByPlay]);

  if (!activeGame) {
    return (
      <Card className="p-10 text-center text-sm text-muted-foreground">
        No games scheduled on this slate.
      </Card>
    );
  }

  const source = details?.landing ?? details?.boxscore ?? activeGame;
  const awayTeam =
    details?.boxscore?.awayTeam ??
    details?.landing?.awayTeam ??
    activeGame.awayTeam;
  const homeTeam =
    details?.boxscore?.homeTeam ??
    details?.landing?.homeTeam ??
    activeGame.homeTeam;

  const [awayColor, homeColor] = getDistinctTeamBarColors(
    awayTeam.abbrev,
    homeTeam.abbrev,
    isDark,
  );
  const homeLogo = getTeamLogoUrl(homeTeam.abbrev, isDark ? "dark" : "light");
  const awayCommon =
    awayTeam.commonName?.default ??
    getTeamByAbbrev(awayTeam.abbrev)?.commonName ??
    awayTeam.abbrev;
  const homeCommon =
    homeTeam.commonName?.default ??
    getTeamByAbbrev(homeTeam.abbrev)?.commonName ??
    homeTeam.abbrev;

  const live = isGameLive(source);
  const upcoming = isGameUpcoming(source);
  const statusLabel = getGameStatusLabel(source) ?? "LIVE";
  const isFav =
    Boolean(favoriteTeam) &&
    (awayTeam.abbrev === favoriteTeam || homeTeam.abbrev === favoriteTeam);

  const statPriority = [
    "sog",
    "faceoffWinningPctg",
    "powerPlay",
    "hits",
    "blockedShots",
    "pim",
  ];
  const rawStats = details?.rightRail?.teamGameStats ?? [];
  const compactStats = statPriority
    .map((cat) => rawStats.find((s) => s.category === cat))
    .filter((s): s is NonNullable<typeof s> => s != null)
    .slice(0, 6);

  function move(direction: number) {
    const index = games.findIndex((g) => g.id === activeGame?.id);
    setManualGameId(
      games[(index + direction + games.length) % games.length].id,
    );
    setAutoCycle(false);
  }
  const line =
    details?.rightRail?.linescore?.byPeriod ??
    details?.landing?.summary?.linescore?.byPeriod ??
    [];
  function club(side: "away" | "home") {
    const team = side === "away" ? awayTeam : homeTeam;
    const tag = live && getTeamSituationTag(activeGame?.situation, side);
    return (
      <span style={jersey(team.abbrev)} className={"spot-team " + side}>
        <Image
          unoptimized
          src={getTeamLogoUrl(team.abbrev, "dark")}
          alt=""
          width={80}
          height={80}
        />
        <span>
          {side === "away" ? awayCommon : homeCommon}
          <small>
            {team.abbrev} · {upcoming ? team.record : (team.sog ?? 0) + " SOG"}{" "}
            {tag || ""}
          </small>
        </span>
        {!upcoming && <b>{team.score ?? 0}</b>}
      </span>
    );
  }
  return (
    <section
      className="spot"
      onTouchStart={(e) =>
        (touchStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        })
      }
      onTouchEnd={(e) => {
        const start = touchStartRef.current;
        touchStartRef.current = null;
        if (!start) return;
        const dx = e.changedTouches[0].clientX - start.x;
        if (
          Math.abs(dx) > 65 &&
          Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - start.y) * 2
        )
          move(-Math.sign(dx));
      }}
    >
      <div className="spot-head">
        <button
          aria-label="Previous matchup"
          disabled={games.length < 2}
          onClick={() => move(-1)}
        >
          <ChevronLeft />
        </button>
        <button
          className="duel"
          aria-label={
            "Game details for " + awayTeam.abbrev + " at " + homeTeam.abbrev
          }
          onClick={() => onOpenFullModal(activeGame)}
        >
          {club("away")}
          <span className="clock-read">
            {isFav && <Star size={14} />}
            {upcoming ? (
              <LocalDateTime
                iso={activeGame.startTimeUTC}
                options={{ hour: "numeric", minute: "2-digit" }}
              />
            ) : (
              statusLabel
            )}
            <small>{live ? "LIVE" : upcoming ? "PUCK DROP" : "RESULT"}</small>
          </span>
          {club("home")}
        </button>
        <button
          aria-label="Next matchup"
          disabled={games.length < 2}
          onClick={() => move(1)}
        >
          <ChevronRight />
        </button>
        {pool.length > 1 && (
          <button
            aria-label={autoCycle ? "Pause rotation" : "Start rotation"}
            onClick={() => setAutoCycle(!autoCycle)}
          >
            {autoCycle ? <Pause /> : <Play />}
          </button>
        )}
      </div>
      <div className="desk">
        <article>
          <h2>
            Shot map <small>{shotMarkers.length} on target</small>
          </h2>
          <div className="mini-rink">
            <NhlRinkSvg
              ariaLabel="Shots on goal"
              centerLogo={homeLogo}
              leftBoardLabel={awayTeam.abbrev}
              rightBoardLabel={homeTeam.abbrev}
              className="w-full"
            >
              {shotMarkers.map((m) => (
                <circle
                  key={m.id}
                  cx={m.x}
                  cy={m.y}
                  r={m.isGoal ? 3.8 : 2}
                  fill={m.isAway ? awayColor : homeColor}
                  stroke={m.isGoal ? "white" : "none"}
                />
              ))}
            </NhlRinkSvg>
          </div>
          <div className="splits">
            {line.map((p, i) => (
              <span key={i}>
                {formatPeriodLabel(p.periodDescriptor, i + 1)} &nbsp;{" "}
                {p.away ?? 0}–{p.home ?? 0}
              </span>
            ))}
          </div>
        </article>
        <article>
          <h2>
            {upcoming
              ? "Matchup"
              : recentGoals.length
                ? "Goals"
                : "Latest plays"}
            <small>
              {error ? "Details unavailable" : activeGame.venue?.default}
            </small>
          </h2>
          {recentGoals.length ? (
            recentGoals.map(({ goal, periodLabel }, i) => (
              <button
                className="event-row"
                key={i}
                onClick={() => onOpenFullModal(activeGame)}
              >
                <b>{getGoalTeamAbbrev(goal)}</b>
                <strong>
                  {getGoalScorerName(goal)}{" "}
                  {goal.strength !== "ev" && goal.strength?.toUpperCase()}
                </strong>
                <span>
                  {periodLabel} · {goal.timeInPeriod}
                </span>
              </button>
            ))
          ) : recentPlays.length ? (
            recentPlays.map((p) => (
              <div className="event-row" key={p.id}>
                <b>{p.teamAbbrev}</b>
                {p.detail || p.title}
                <small>{p.clock}</small>
              </div>
            ))
          ) : (
            <button
              className="idle"
              onClick={() => onOpenFullModal(activeGame)}
            >
              {upcoming ? "Open preview" : "Open game details"} →
            </button>
          )}
        </article>
        <article>
          <h2>
            Team stats{" "}
            <small>
              {awayTeam.abbrev} / {homeTeam.abbrev}
            </small>
          </h2>
          {compactStats.map((s) => {
            const a = parseStatVal(s.awayValue),
              b = parseStatVal(s.homeValue);
            return (
              <div className="split-stat" key={s.category}>
                <b>{formatStatDisplay(s.category, s.awayValue)}</b>
                {STAT_META[s.category]}
                <b>{formatStatDisplay(s.category, s.homeValue)}</b>
                <i style={{ background: homeColor }}>
                  <span
                    style={{
                      width: (a + b ? (a / (a + b)) * 100 : 50) + "%",
                      background: awayColor,
                    }}
                  />
                </i>
              </div>
            );
          })}
          {!compactStats.length && (
            <p className="idle">
              {upcoming
                ? "Stats appear after puck drop"
                : "Waiting for team stats"}
            </p>
          )}
        </article>
      </div>
      <SpotlightBroadcastTicker
        games={games}
        activeGameId={activeGame.id}
        details={details}
        paused={paused}
        onSelectGame={(id) => {
          setManualGameId(id);
          setAutoCycle(false);
        }}
      />
    </section>
  );
}
