"use client";

import useSWR from "swr";
import { Link } from "@heroui/react";
import PreviewBanner from "./PreviewBanner";
import PlayersToWatchCard from "./PlayersToWatchCard";
import GoaltendingCard from "./GoaltendingCard";
import RosterSeasonCard from "./RosterSeasonCard";
import PreviewSidebar from "./PreviewSidebar";
import TeamStatsComparison from "../../../components/games/TeamStatsComparison";
import SkaterStatsTable from "../../../components/games/SkaterStatsTable";
import GoalieStatsTable from "../../../components/games/GoalieStatsTable";

const fetcher = async (url) => {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Failed to fetch game preview");
  }
  return res.json();
};

function ScoringSummarySection({ summary, awayTeam, homeTeam }) {
  const periods = summary?.scoring ?? [];
  if (!periods.length) return null;

  return (
    <section className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 sm:p-5 space-y-3">
      <h2 className="text-base font-extrabold tracking-tight">Scoring Summary</h2>
      <div className="space-y-3">
        {periods.map((periodBlock, idx) => {
          const label =
            periodBlock.periodDescriptor?.periodType === "OT"
              ? "Overtime"
              : periodBlock.periodDescriptor?.periodType === "SO"
                ? "Shootout"
                : `Period ${periodBlock.periodDescriptor?.number ?? idx + 1}`;
          const goals = periodBlock.goals ?? [];

          return (
            <div
              key={label + idx}
              className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 p-3 space-y-2"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                {label}
              </div>
              {goals.length === 0 ? (
                <p className="text-xs text-neutral-400">No goals</p>
              ) : (
                <div className="space-y-1.5 text-xs">
                  {goals.map((g, gIdx) => {
                    const assists = (g.assists ?? [])
                      .map((a) => a.name?.default)
                      .filter(Boolean)
                      .join(", ");
                    return (
                      <div
                        key={g.eventId ?? g.goalModifier ?? gIdx}
                        className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 dark:border-neutral-800/60 last:border-b-0 pb-1.5 last:pb-0"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold text-neutral-900 dark:text-neutral-100">
                            {g.teamAbbrev?.default ?? g.teamAbbrev ?? ""}
                          </span>
                          <span className="font-semibold truncate">
                            {g.name?.default ?? g.scorer?.default ?? "Goal"}
                          </span>
                          <span className="text-neutral-500 dark:text-neutral-400 truncate">
                            {assists ? `(${assists})` : "(Unassisted)"}
                          </span>
                        </div>
                        <span className="tabular-nums text-[11px] text-neutral-500 dark:text-neutral-400 shrink-0">
                          {g.timeInPeriod ?? ""} • {g.awayScore ?? awayTeam?.score ?? 0}–{g.homeScore ?? homeTeam?.score ?? 0}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function GamePreviewPage({ gameId }) {
  const { data, error, isLoading } = useSWR(
    gameId ? `/api/game/${gameId}` : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-3 sm:px-5 py-8 text-sm text-neutral-500 dark:text-neutral-400">
        Loading game details…
      </div>
    );
  }

  const landing = data?.landing ?? null;
  const boxscore = data?.boxscore ?? null;

  if (error || (!landing && !boxscore)) {
    return (
      <div className="mx-auto max-w-6xl px-3 sm:px-5 py-8 space-y-3">
        <div className="rounded-xl border border-red-300/60 bg-red-50 dark:bg-red-950/30 p-4 text-xs text-red-700 dark:text-red-300">
          Unable to load game data for game {gameId}.
        </div>
        <Link href="/" className="text-xs font-semibold">
          ← Back to Scoreboard
        </Link>
      </div>
    );
  }

  const source = landing ?? boxscore;
  const awayTeam = boxscore?.awayTeam ?? landing?.awayTeam;
  const homeTeam = boxscore?.homeTeam ?? landing?.homeTeam;

  const awayStats =
    boxscore?.playerByGameStats?.awayTeam ?? landing?.playerByGameStats?.awayTeam;
  const homeStats =
    boxscore?.playerByGameStats?.homeTeam ?? landing?.playerByGameStats?.homeTeam;
  const hasBoxscorePlayers = Boolean(
    awayStats?.forwards?.length ||
      awayStats?.defense?.length ||
      homeStats?.forwards?.length ||
      homeStats?.defense?.length
  );

  const hasMatchupPreview = Boolean(
    landing?.matchup?.skaterComparison?.leaders?.length ||
      landing?.matchup?.goalieComparison ||
      landing?.skaterSeasonStats?.skaters?.length
  );

  const awayGoalies = awayStats?.goalies ?? [];
  const homeGoalies = homeStats?.goalies ?? [];

  return (
    <div className="mx-auto max-w-6xl px-3 sm:px-5 space-y-4">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-xs font-semibold">
          ← Back to Scoreboard
        </Link>
        <span className="text-[11px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          {source?.gameState === "FUT" || source?.gameState === "PRE"
            ? "Game Preview"
            : "Game Center"}
        </span>
      </div>

      <PreviewBanner
        landing={source}
        awayTeam={awayTeam}
        homeTeam={homeTeam}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1.65fr_1fr] gap-4 items-start">
        <div className="space-y-4">
          {hasMatchupPreview && (
            <>
              <PlayersToWatchCard
                skaterComparison={landing.matchup?.skaterComparison}
                awayTeam={awayTeam}
                homeTeam={homeTeam}
              />
              <GoaltendingCard
                goalieComparison={landing.matchup?.goalieComparison}
                awayTeam={awayTeam}
                homeTeam={homeTeam}
              />
              <RosterSeasonCard
                skaterSeasonStats={landing.skaterSeasonStats}
                awayTeam={awayTeam}
                homeTeam={homeTeam}
              />
            </>
          )}

          {landing?.summary?.scoring && (
            <ScoringSummarySection
              summary={landing.summary}
              awayTeam={awayTeam}
              homeTeam={homeTeam}
            />
          )}

          {hasBoxscorePlayers && (
            <>
              <TeamStatsComparison
                awayTeam={awayTeam}
                homeTeam={homeTeam}
                awayStats={awayStats}
                homeStats={homeStats}
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <SkaterStatsTable
                  title={`${awayTeam?.abbrev} Forwards`}
                  skaters={awayStats?.forwards}
                />
                <SkaterStatsTable
                  title={`${homeTeam?.abbrev} Forwards`}
                  skaters={homeStats?.forwards}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <SkaterStatsTable
                  title={`${awayTeam?.abbrev} Defence`}
                  skaters={awayStats?.defense}
                />
                <SkaterStatsTable
                  title={`${homeTeam?.abbrev} Defence`}
                  skaters={homeStats?.defense}
                />
              </div>
              {(awayGoalies.length > 0 || homeGoalies.length > 0) && (
                <div className="space-y-3">
                  <GoalieStatsTable
                    title={`${awayTeam?.abbrev} Goalies`}
                    goalies={awayGoalies}
                  />
                  <GoalieStatsTable
                    title={`${homeTeam?.abbrev} Goalies`}
                    goalies={homeGoalies}
                  />
                </div>
              )}
            </>
          )}

          {!hasMatchupPreview && !landing?.summary?.scoring && !hasBoxscorePlayers && (
            <div className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 text-xs text-neutral-500 dark:text-neutral-400">
              Additional game details aren't available yet for this game.
            </div>
          )}
        </div>

        <PreviewSidebar
          landing={source}
          awayTeam={awayTeam}
          homeTeam={homeTeam}
        />
      </div>
    </div>
  );
}