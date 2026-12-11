"use client";

import { Card } from "@heroui/react";
import { getTeamBarColor } from "../../lib/teams";
import { useIsDarkTheme } from "../../lib/useThemeState";

function sumTeamStat(teamStats, field) {
  if (!teamStats) return 0;
  const skaters = [
    ...(teamStats.forwards ?? []),
    ...(teamStats.defense ?? []),
  ];
  const goalies = teamStats.goalies ?? [];

  const skaterSum = skaters.reduce(
    (acc, p) => acc + (Number(p?.[field]) || 0),
    0
  );
  const goalieSum = goalies.reduce(
    (acc, g) => acc + (Number(g?.[field]) || 0),
    0
  );
  return skaterSum + goalieSum;
}

function StatComparisonRow({ label, awayVal, homeVal, awayColor, homeColor }) {
  const awayNum = Number(awayVal ?? 0);
  const homeNum = Number(homeVal ?? 0);
  const hasValues = awayVal != null && homeVal != null;
  const total = awayNum + homeNum;
  const awayPct =
    hasValues && total > 0 ? Number(((awayNum / total) * 100).toFixed(2)) : 0;
  const homePct = hasValues && total > 0 ? Number((100 - awayPct).toFixed(2)) : 0;

  return (
    <div className="space-y-1.5 border-b border-separator py-2.5 last:border-b-0 last:pb-0">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs">
        <span
          className={
            hasValues && awayNum > homeNum
              ? "font-bold tabular-nums text-foreground"
              : "font-medium tabular-nums text-muted"
          }
        >
          {awayVal ?? "—"}
        </span>
        <span className="px-2 text-xs text-muted">{label}</span>
        <span
          className={
            hasValues && homeNum > awayNum
              ? "text-right font-bold tabular-nums text-foreground"
              : "text-right font-medium tabular-nums text-muted"
          }
        >
          {homeVal ?? "—"}
        </span>
      </div>

      {hasValues && total > 0 && (
        <div
          aria-hidden="true"
          className="relative flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-surface-secondary"
        >
          {awayPct > 0 && (
            <div
              className="h-full transition-all motion-reduce:transition-none"
              style={{ width: `${awayPct}%`, backgroundColor: awayColor }}
            />
          )}
          {homePct > 0 && (
            <div
              className="h-full transition-all motion-reduce:transition-none"
              style={{ width: `${homePct}%`, backgroundColor: homeColor }}
            />
          )}
          <span className="pointer-events-none absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-surface/80" />
        </div>
      )}
    </div>
  );
}

export default function TeamStatsComparison({
  awayTeam,
  homeTeam,
  awayStats,
  homeStats,
}) {
  const isDark = useIsDarkTheme();
  const awayColor = getTeamBarColor(awayTeam?.abbrev, isDark);
  const homeColor = getTeamBarColor(homeTeam?.abbrev, isDark);

  const awayPim = awayStats ? sumTeamStat(awayStats, "pim") : null;
  const homePim = homeStats ? sumTeamStat(homeStats, "pim") : null;

  const awayPpg = awayStats ? sumTeamStat(awayStats, "powerPlayGoals") : null;
  const homePpg = homeStats ? sumTeamStat(homeStats, "powerPlayGoals") : null;

  const awayHits = awayStats ? sumTeamStat(awayStats, "hits") : null;
  const homeHits = homeStats ? sumTeamStat(homeStats, "hits") : null;

  const awayBlocks = awayStats ? sumTeamStat(awayStats, "blockedShots") : null;
  const homeBlocks = homeStats ? sumTeamStat(homeStats, "blockedShots") : null;

  return (
    <Card className="gap-2 border border-border">
      <Card.Header>
        <div className="flex items-center justify-between text-xs font-semibold text-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2.5 rounded-full"
              style={{ backgroundColor: awayColor }}
            />
            {awayTeam?.abbrev}
          </span>
          <Card.Title className="text-xs font-semibold text-muted">
            Team stats
          </Card.Title>
          <span className="inline-flex items-center gap-1.5">
            {homeTeam?.abbrev}
            <span
              aria-hidden="true"
              className="size-2.5 rounded-full"
              style={{ backgroundColor: homeColor }}
            />
          </span>
        </div>
      </Card.Header>
      <Card.Content className="gap-0">
        <StatComparisonRow
          label="Shots on goal"
          awayVal={awayTeam?.sog}
          homeVal={homeTeam?.sog}
          awayColor={awayColor}
          homeColor={homeColor}
        />
        <StatComparisonRow
          label="PP goals"
          awayVal={awayPpg}
          homeVal={homePpg}
          awayColor={awayColor}
          homeColor={homeColor}
        />
        <StatComparisonRow
          label="Hits"
          awayVal={awayHits}
          homeVal={homeHits}
          awayColor={awayColor}
          homeColor={homeColor}
        />
        <StatComparisonRow
          label="Blocked shots"
          awayVal={awayBlocks}
          homeVal={homeBlocks}
          awayColor={awayColor}
          homeColor={homeColor}
        />
        <StatComparisonRow
          label="Penalty minutes"
          awayVal={awayPim}
          homeVal={homePim}
          awayColor={awayColor}
          homeColor={homeColor}
        />
      </Card.Content>
    </Card>
  );
}
