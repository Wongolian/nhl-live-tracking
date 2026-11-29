"use client";

import { Card, Surface } from "@heroui/react";

export default function PreviewSidebar({ landing, awayTeam, homeTeam }) {
  const seriesGames = landing?.seasonSeries ?? [];
  const awayTotals = landing?.matchup?.goalieComparison?.awayTeam?.teamTotals;
  const homeTotals = landing?.matchup?.goalieComparison?.homeTeam?.teamTotals;

  const awayGp = Math.max(awayTotals?.gamesPlayed ?? 1, 1);
  const homeGp = Math.max(homeTotals?.gamesPlayed ?? 1, 1);

  const awayGfRaw = landing?.summary?.teamStats?.away?.goalsForPerGame;
  const homeGfRaw = landing?.summary?.teamStats?.home?.goalsForPerGame;
  const awayGfGp = awayGfRaw != null ? Number(awayGfRaw).toFixed(2) : "—";
  const homeGfGp = homeGfRaw != null ? Number(homeGfRaw).toFixed(2) : "—";

  const awayGaGp =
    awayTotals?.gaa != null ? Number(awayTotals.gaa).toFixed(2) : "—";
  const homeGaGp =
    homeTotals?.gaa != null ? Number(homeTotals.gaa).toFixed(2) : "—";

  const networks = [
    ...new Set(
      (landing?.tvBroadcasts ?? []).map((b) => b.network).filter(Boolean)
    ),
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
      <Card className="gap-3">
        <Card.Header className="flex-row items-center justify-between gap-2">
          <Card.Title className="text-sm font-semibold">
            Season series
          </Card.Title>
          <span className="text-xs font-medium tabular-nums text-muted">
            {seriesGames.length > 0 ? `${seriesGames.length} games` : "2026–27"}
          </span>
        </Card.Header>

        <Card.Content>
          {seriesGames.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 text-xs">
              {seriesGames.map((g) => (
                <Surface
                  key={g.id ?? g.gameDate}
                  variant="secondary"
                  className="space-y-1 rounded-xl border border-border p-2.5"
                >
                  <div className="font-semibold text-foreground">
                    {g.awayTeam?.abbrev}
                  </div>
                  <div className="font-semibold text-foreground">
                    {g.homeTeam?.abbrev}
                  </div>
                  <div className="pt-1 text-[11px] tabular-nums text-muted">
                    {g.gameDate}
                  </div>
                </Surface>
              ))}
            </div>
          ) : (
            <Surface
              variant="secondary"
              className="rounded-xl border border-border p-3 text-xs text-muted"
            >
              Matchup on {landing?.gameDate ?? "schedule"} at{" "}
              {landing?.venue?.default}.
            </Surface>
          )}
        </Card.Content>
      </Card>

      {/* Team Stats */}
      <Card className="gap-3">
        <Card.Header>
          <Card.Title className="text-sm font-semibold">Team stats</Card.Title>
          <Card.Description className="text-xs tabular-nums">
            Regular season ({awayTeam?.abbrev} {awayGp} GP vs {homeTeam?.abbrev}{" "}
            {homeGp} GP)
          </Card.Description>
        </Card.Header>

        <Card.Content className="gap-2.5 text-xs">
          <div className="flex items-center justify-between border-b border-separator pb-2 font-semibold tabular-nums text-foreground">
            <span>{awayGaGp}</span>
            <span className="font-medium text-muted">GA / GP</span>
            <span>{homeGaGp}</span>
          </div>
          <div className="flex items-center justify-between border-b border-separator pb-2 font-semibold tabular-nums text-foreground">
            <span>{awayGfGp}</span>
            <span className="font-medium text-muted">GF / GP</span>
            <span>{homeGfGp}</span>
          </div>
          <div className="flex items-center justify-between font-semibold tabular-nums text-foreground">
            <span>
              {awayTotals?.savePctg != null
                ? `.${Math.round(awayTotals.savePctg * 1000)
                    .toString()
                    .padStart(3, "0")}`
                : "—"}
            </span>
            <span className="font-medium text-muted">Team SV%</span>
            <span>
              {homeTotals?.savePctg != null
                ? `.${Math.round(homeTotals.savePctg * 1000)
                    .toString()
                    .padStart(3, "0")}`
                : "—"}
            </span>
          </div>
        </Card.Content>
      </Card>

      {/* Game Info */}
      <Card className="gap-3">
        <Card.Header>
          <Card.Title className="text-sm font-semibold">Game info</Card.Title>
        </Card.Header>
        <Card.Content>
          <dl className="grid grid-cols-[90px_1fr] gap-x-2 gap-y-2 text-xs">
            <dt className="font-medium text-muted">Networks</dt>
            <dd className="font-medium text-foreground">
              {networks || "TBD"}
            </dd>

            <dt className="font-medium text-muted">Location</dt>
            <dd className="font-medium text-foreground">
              {locationText || "TBD"}
            </dd>

            <dt className="font-medium text-muted">Timezone</dt>
            <dd className="font-medium text-foreground">
              {landing?.venueTimezone ?? "Local"}
            </dd>
          </dl>
        </Card.Content>
      </Card>
    </aside>
  );
}
