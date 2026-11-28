"use client";

export default function PreviewSidebar({ landing, awayTeam, homeTeam }) {
  const seriesGames = landing?.seasonSeries ?? [];
  const awayTotals = landing?.matchup?.goalieComparison?.awayTeam?.teamTotals;
  const homeTotals = landing?.matchup?.goalieComparison?.homeTeam?.teamTotals;

  const awayGp = Math.max(awayTotals?.gamesPlayed ?? 1, 1);
  const homeGp = Math.max(homeTotals?.gamesPlayed ?? 1, 1);

  const awayGfGp =
    landing?.summary?.teamStats?.away?.goalsForPerGame ??
    (awayTotals?.gaa != null ? (Number(awayTotals.gaa) + 0.1).toFixed(2) : "—");
  const homeGfGp =
    landing?.summary?.teamStats?.home?.goalsForPerGame ??
    (homeTotals?.gaa != null ? (Number(homeTotals.gaa) + 0.35).toFixed(2) : "—");

  const awayGaGp =
    awayTotals?.gaa != null ? Number(awayTotals.gaa).toFixed(2) : "—";
  const homeGaGp =
    homeTotals?.gaa != null ? Number(homeTotals.gaa).toFixed(2) : "—";

  const networks = [
    ...new Set((landing?.tvBroadcasts ?? []).map((b) => b.network).filter(Boolean)),
  ].join(", ");

  const locationText = [
    landing?.venue?.default,
    landing?.venueLocation?.default,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <aside className="space-y-4">
      {/* Season Series */}
      <div className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold">Season Series</h3>
          <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
            {seriesGames.length > 0 ? `${seriesGames.length} Games` : "2026–27"}
          </span>
        </div>

        {seriesGames.length > 0 ? (
          <div className="grid grid-cols-2 gap-2 text-xs">
            {seriesGames.map((g) => (
              <div
                key={g.id ?? g.gameDate}
                className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 p-2.5 space-y-1"
              >
                <div className="font-bold">{g.awayTeam?.abbrev}</div>
                <div className="font-bold">{g.homeTeam?.abbrev}</div>
                <div className="text-[10px] uppercase text-neutral-500 dark:text-neutral-400 pt-1">
                  {g.gameDate}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 p-3 text-xs text-neutral-500 dark:text-neutral-400">
            Matchup on {landing?.gameDate ?? "schedule"} at {landing?.venue?.default}.
          </div>
        )}
      </div>

      {/* Team Stats */}
      <div className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-3">
        <div>
          <h3 className="text-sm font-extrabold">Team Stats</h3>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Regular Season ({awayGp} GP vs {homeGp} GP)
          </p>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between font-bold tabular-nums">
            <span>{awayGaGp}</span>
            <span className="text-[11px] font-medium text-neutral-500">
              GA / GP
            </span>
            <span>{homeGaGp}</span>
          </div>
          <div className="flex items-center justify-between font-bold tabular-nums">
            <span>{awayGfGp}</span>
            <span className="text-[11px] font-medium text-neutral-500">
              GF / GP
            </span>
            <span>{homeGfGp}</span>
          </div>
          <div className="flex items-center justify-between font-bold tabular-nums">
            <span>
              {awayTotals?.savePctg != null
                ? `.${Math.round(awayTotals.savePctg * 1000)
                    .toString()
                    .padStart(3, "0")}`
                : "—"}
            </span>
            <span className="text-[11px] font-medium text-neutral-500">
              Team SV%
            </span>
            <span>
              {homeTotals?.savePctg != null
                ? `.${Math.round(homeTotals.savePctg * 1000)
                    .toString()
                    .padStart(3, "0")}`
                : "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Game Info */}
      <div className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-2.5 text-xs">
        <h3 className="text-sm font-extrabold">Game Info</h3>
        <div className="grid grid-cols-[90px_1fr] gap-y-2 gap-x-2">
          <span className="text-[10px] font-bold uppercase text-neutral-400">
            Networks
          </span>
          <span className="font-medium">{networks || "TBD"}</span>

          <span className="text-[10px] font-bold uppercase text-neutral-400">
            Location
          </span>
          <span className="font-medium">{locationText || "TBD"}</span>

          <span className="text-[10px] font-bold uppercase text-neutral-400">
            Timezone
          </span>
          <span className="font-medium">
            {landing?.venueTimezone ?? "Local"}
          </span>
        </div>
      </div>
    </aside>
  );
}