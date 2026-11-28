"use client";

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

function StatComparisonRow({ label, awayVal, homeVal }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1.5 text-xs border-b border-neutral-100 dark:border-neutral-800/80 last:border-b-0">
      <span className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
        {awayVal ?? "—"}
      </span>
      <span className="text-[11px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400 px-2">
        {label}
      </span>
      <span className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100 text-right">
        {homeVal ?? "—"}
      </span>
    </div>
  );
}

export default function TeamStatsComparison({
  awayTeam,
  homeTeam,
  awayStats,
  homeStats,
}) {
  const awayPim = awayStats ? sumTeamStat(awayStats, "pim") : null;
  const homePim = homeStats ? sumTeamStat(homeStats, "pim") : null;

  const awayPpg = awayStats ? sumTeamStat(awayStats, "powerPlayGoals") : null;
  const homePpg = homeStats ? sumTeamStat(homeStats, "powerPlayGoals") : null;

  const awayHits = awayStats ? sumTeamStat(awayStats, "hits") : null;
  const homeHits = homeStats ? sumTeamStat(homeStats, "hits") : null;

  const awayBlocks = awayStats ? sumTeamStat(awayStats, "blockedShots") : null;
  const homeBlocks = homeStats ? sumTeamStat(homeStats, "blockedShots") : null;

  return (
    <section className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 p-3">
      <div className="mb-2 flex items-center justify-between text-xs font-semibold text-neutral-600 dark:text-neutral-300">
        <span>{awayTeam?.abbrev}</span>
        <span>Team Stats</span>
        <span>{homeTeam?.abbrev}</span>
      </div>
      <StatComparisonRow
        label="Shots on Goal"
        awayVal={awayTeam?.sog}
        homeVal={homeTeam?.sog}
      />
      <StatComparisonRow label="PP Goals" awayVal={awayPpg} homeVal={homePpg} />
      <StatComparisonRow label="Hits" awayVal={awayHits} homeVal={homeHits} />
      <StatComparisonRow
        label="Blocked Shots"
        awayVal={awayBlocks}
        homeVal={homeBlocks}
      />
      <StatComparisonRow
        label="Penalty Min"
        awayVal={awayPim}
        homeVal={homePim}
      />
    </section>
  );
}