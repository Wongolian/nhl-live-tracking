"use client";

import NextLink from "next/link";
import useSWR from "swr";
import { Alert, Card, Chip, Skeleton, Spinner, Surface } from "@heroui/react";
import { gameDetailsKey } from "../../../lib/cacheKeys";
import { jsonFetcher } from "../../../lib/fetcher";
import PreviewBanner from "./PreviewBanner";
import PlayersToWatchCard from "./PlayersToWatchCard";
import GoaltendingCard from "./GoaltendingCard";
import RosterSeasonCard from "./RosterSeasonCard";
import PreviewSidebar from "./PreviewSidebar";
import TeamStatsComparison from "../../../components/games/TeamStatsComparison";
import SkaterStatsTable from "../../../components/games/SkaterStatsTable";
import GoalieStatsTable from "../../../components/games/GoalieStatsTable";

function ScoringSummarySection({ summary, awayTeam, homeTeam }) {
  const periods = summary?.scoring ?? [];
  if (!periods.length) return null;

  return (
    <Card>
      <Card.Header>
        <Card.Title className="text-base font-semibold tracking-tight">
          Scoring summary
        </Card.Title>
      </Card.Header>
      <Card.Content className="gap-3">
        {periods.map((periodBlock, idx) => {
          const label =
            periodBlock.periodDescriptor?.periodType === "OT"
              ? "Overtime"
              : periodBlock.periodDescriptor?.periodType === "SO"
                ? "Shootout"
                : `Period ${periodBlock.periodDescriptor?.number ?? idx + 1}`;
          const goals = periodBlock.goals ?? [];

          return (
            <Surface
              key={label + idx}
              variant="secondary"
              className="space-y-2 rounded-xl border border-border p-3"
            >
              <div className="text-xs font-semibold text-muted">{label}</div>
              {goals.length === 0 ? (
                <p className="text-xs text-muted">No goals</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {goals.map((g, gIdx) => {
                    const assists = (g.assists ?? [])
                      .map((a) => a.name?.default)
                      .filter(Boolean)
                      .join(", ");
                    return (
                      <div
                        key={g.eventId ?? g.goalModifier ?? gIdx}
                        className="flex flex-wrap items-center justify-between gap-2 border-b border-separator pb-2 last:border-b-0 last:pb-0"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Chip size="sm" variant="soft" className="shrink-0">
                            {g.teamAbbrev?.default ?? g.teamAbbrev ?? ""}
                          </Chip>
                          <span className="truncate font-semibold text-foreground">
                            {g.name?.default ?? g.scorer?.default ?? "Goal"}
                          </span>
                          <span className="truncate text-muted">
                            {assists ? `(${assists})` : "(Unassisted)"}
                          </span>
                        </div>
                        <span className="shrink-0 text-xs tabular-nums text-muted">
                          {g.timeInPeriod ?? ""} •{" "}
                          {g.awayScore ?? awayTeam?.score ?? 0}–
                          {g.homeScore ?? homeTeam?.score ?? 0}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Surface>
          );
        })}
      </Card.Content>
    </Card>
  );
}

export default function GamePreviewPage({ gameId }) {
  const { data, error, isLoading } = useSWR(
    gameId ? gameDetailsKey(gameId) : null,
    jsonFetcher,
    {
      revalidateOnFocus: true,
      revalidateIfStale: false,
      dedupingInterval: 5000,
      refreshInterval: (latestData) => {
        const state =
          latestData?.boxscore?.gameState ?? latestData?.landing?.gameState;
        return state === "LIVE" || state === "CRIT" ? 15000 : 0;
      },
    }
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-4 px-3 sm:px-5 lg:px-6 py-6">
        <div className="flex items-center gap-2 text-xs text-muted">
          <Spinner size="sm" />
          <span>Loading game details…</span>
        </div>
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-[1.65fr_1fr] gap-4">
          <Skeleton className="h-80 w-full rounded-2xl" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  const landing = data?.landing ?? null;
  const boxscore = data?.boxscore ?? null;

  if (error || (!landing && !boxscore)) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-3 sm:px-5 py-8">
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Unable to load game data</Alert.Title>
            <Alert.Description>
              Could not load game data for game {gameId}.
            </Alert.Description>
          </Alert.Content>
        </Alert>
        <NextLink href="/" className="link text-sm font-medium">
          ← Back to scoreboard
        </NextLink>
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
    <div className="mx-auto max-w-7xl space-y-4 px-3 sm:px-5 lg:px-6">
      <div className="flex items-center justify-between gap-2">
        <NextLink href="/" className="link text-xs font-medium">
          ← Back to scoreboard
        </NextLink>
        <Chip size="sm" variant="soft">
          {source?.gameState === "FUT" || source?.gameState === "PRE"
            ? "Game preview"
            : "Game center"}
        </Chip>
      </div>

      <PreviewBanner
        landing={source}
        awayTeam={awayTeam}
        homeTeam={homeTeam}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1.65fr_1fr] gap-4 items-start">
        <div className="min-w-0 space-y-4">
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
                  title={`${awayTeam?.abbrev} forwards`}
                  skaters={awayStats?.forwards}
                  teamAbbrev={awayTeam?.abbrev}
                />
                <SkaterStatsTable
                  title={`${homeTeam?.abbrev} forwards`}
                  skaters={homeStats?.forwards}
                  teamAbbrev={homeTeam?.abbrev}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <SkaterStatsTable
                  title={`${awayTeam?.abbrev} defence`}
                  skaters={awayStats?.defense}
                  teamAbbrev={awayTeam?.abbrev}
                />
                <SkaterStatsTable
                  title={`${homeTeam?.abbrev} defence`}
                  skaters={homeStats?.defense}
                  teamAbbrev={homeTeam?.abbrev}
                />
              </div>
              {(awayGoalies.length > 0 || homeGoalies.length > 0) && (
                <div className="space-y-3">
                  <GoalieStatsTable
                    title={`${awayTeam?.abbrev} goalies`}
                    goalies={awayGoalies}
                    teamAbbrev={awayTeam?.abbrev}
                  />
                  <GoalieStatsTable
                    title={`${homeTeam?.abbrev} goalies`}
                    goalies={homeGoalies}
                    teamAbbrev={homeTeam?.abbrev}
                  />
                </div>
              )}
            </>
          )}

          {!hasMatchupPreview &&
            !landing?.summary?.scoring &&
            !hasBoxscorePlayers && (
              <Card>
                <Card.Content>
                  <p className="text-sm text-muted">
                    Additional game details aren&apos;t available yet for this
                    game.
                  </p>
                </Card.Content>
              </Card>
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
