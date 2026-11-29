"use client";

import { Avatar, Card, Chip, ScrollShadow, Surface } from "@heroui/react";

function formatSvPct(pct) {
  if (pct == null || Number.isNaN(Number(pct))) return "—";
  const num = Number(pct);
  if (num >= 1) return "1.000";
  return `.${Math.round(num * 1000)
    .toString()
    .padStart(3, "0")}`;
}

function formatGaa(gaa) {
  if (gaa == null || Number.isNaN(Number(gaa))) return "—";
  return Number(gaa).toFixed(2);
}

export default function MatchupPreview({ landing, awayTeam, homeTeam }) {
  const matchup = landing?.matchup;
  if (!matchup) return null;

  const skaterLeaders = matchup.skaterComparison?.leaders ?? [];
  const contextLabel =
    matchup.skaterComparison?.contextLabel?.replaceAll("_", " ") ?? "recent";
  const goalieComp = matchup.goalieComparison;

  const seasonSkaters = landing?.skaterSeasonStats?.skaters ?? [];
  const awayTopSkaters = [...seasonSkaters]
    .filter((p) => p.teamId === awayTeam?.id)
    .sort((a, b) => (b.points ?? 0) - (a.points ?? 0))
    .slice(0, 6);
  const homeTopSkaters = [...seasonSkaters]
    .filter((p) => p.teamId === homeTeam?.id)
    .sort((a, b) => (b.points ?? 0) - (a.points ?? 0))
    .slice(0, 6);

  return (
    <div className="space-y-4">
      {skaterLeaders.length > 0 && (
        <Card className="gap-3 border border-border">
          <Card.Header className="flex-row items-center justify-between gap-2">
            <Card.Title className="text-sm font-semibold capitalize">
              Skater leaders ({contextLabel})
            </Card.Title>
            <Chip size="sm" variant="soft">
              {awayTeam?.abbrev} vs {homeTeam?.abbrev}
            </Chip>
          </Card.Header>

          <Card.Content className="gap-2">
            {skaterLeaders.map((item) => {
              const awayL = item.awayLeader;
              const homeL = item.homeLeader;
              return (
                <Surface
                  key={item.category}
                  variant="secondary"
                  className="space-y-1.5 rounded-xl p-2.5 text-xs sm:space-y-0"
                >
                  <div className="text-center text-[11px] font-medium capitalize text-muted sm:hidden">
                    {item.category}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                      <Avatar size="sm" className="shrink-0 bg-surface">
                        <Avatar.Image
                          src={awayL?.headshot}
                          alt={awayL?.name?.default}
                          loading="lazy"
                        />
                        <Avatar.Fallback>{awayTeam?.abbrev}</Avatar.Fallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold text-foreground">
                          {awayL?.name?.default}
                        </div>
                        <div className="truncate text-[11px] text-muted">
                          {awayTeam?.abbrev} • #{awayL?.sweaterNumber}
                        </div>
                      </div>
                      <span className="ml-auto shrink-0 text-sm font-bold tabular-nums text-foreground">
                        {awayL?.value ?? 0}
                      </span>
                    </div>

                    <span className="hidden sm:inline px-2 text-xs font-medium capitalize text-muted">
                      {item.category}
                    </span>

                    <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                      <span className="mr-auto shrink-0 text-sm font-bold tabular-nums text-foreground">
                        {homeL?.value ?? 0}
                      </span>
                      <div className="min-w-0 flex-1 text-right">
                        <div className="truncate font-semibold text-foreground">
                          {homeL?.name?.default}
                        </div>
                        <div className="truncate text-[11px] text-muted">
                          #{homeL?.sweaterNumber} • {homeTeam?.abbrev}
                        </div>
                      </div>
                      <Avatar size="sm" className="shrink-0 bg-surface">
                        <Avatar.Image
                          src={homeL?.headshot}
                          alt={homeL?.name?.default}
                          loading="lazy"
                        />
                        <Avatar.Fallback>{homeTeam?.abbrev}</Avatar.Fallback>
                      </Avatar>
                    </div>
                  </div>
                </Surface>
              );
            })}
          </Card.Content>
        </Card>
      )}

      {goalieComp && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { team: awayTeam, data: goalieComp.awayTeam },
            { team: homeTeam, data: goalieComp.homeTeam },
          ].map(({ team, data }) => (
            <Card key={team?.abbrev} className="gap-2.5 border border-border">
              <Card.Header className="flex-row items-center justify-between gap-2">
                <Card.Title className="text-xs font-semibold">
                  {team?.abbrev} goalies
                </Card.Title>
                {data?.teamTotals && (
                  <span className="text-xs tabular-nums text-muted">
                    GAA {formatGaa(data.teamTotals.gaa)} • SV%{" "}
                    {formatSvPct(data.teamTotals.savePctg)}
                  </span>
                )}
              </Card.Header>

              <Card.Content className="gap-2 text-xs">
                {(data?.leaders ?? []).map((g) => (
                  <div
                    key={g.playerId}
                    className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Avatar size="sm" className="size-7 shrink-0 bg-surface-secondary">
                        <Avatar.Image
                          src={g.headshot}
                          alt={g.name?.default}
                          loading="lazy"
                        />
                        <Avatar.Fallback>{team?.abbrev}</Avatar.Fallback>
                      </Avatar>
                      <span className="truncate font-medium text-foreground">
                        {g.name?.default}
                      </span>
                    </div>
                    <span className="pl-9 sm:pl-0 shrink-0 tabular-nums text-muted">
                      {g.record} • {formatGaa(g.gaa)} GAA •{" "}
                      {formatSvPct(g.savePctg)}
                    </span>
                  </div>
                ))}
              </Card.Content>
            </Card>
          ))}
        </div>
      )}

      {(awayTopSkaters.length > 0 || homeTopSkaters.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            {
              label: `${awayTeam?.abbrev} top skaters (season)`,
              list: awayTopSkaters,
            },
            {
              label: `${homeTeam?.abbrev} top skaters (season)`,
              list: homeTopSkaters,
            },
          ].map((group) => (
            <Card
              key={group.label}
              className="min-w-0 gap-2 overflow-hidden border border-border p-3.5"
            >
              <Card.Header>
                <Card.Title className="text-xs font-semibold">
                  {group.label}
                </Card.Title>
              </Card.Header>
              <Card.Content className="min-w-0">
                <ScrollShadow orientation="horizontal" className="w-full">
                  <table className="w-full text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-separator text-[11px] text-muted">
                      <th className="py-1.5 text-left font-medium">Player</th>
                      <th className="py-1.5 text-right font-medium">GP</th>
                      <th className="py-1.5 text-right font-medium">G</th>
                      <th className="py-1.5 text-right font-medium">A</th>
                      <th className="py-1.5 text-right font-medium">P</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.list.map((p) => (
                      <tr
                        key={p.playerId}
                        className="border-b border-separator last:border-b-0"
                      >
                        <td className="max-w-[130px] truncate py-1.5 pr-2 font-medium text-foreground">
                          {p.name?.default}
                        </td>
                        <td className="py-1.5 text-right text-muted">
                          {p.gamesPlayed ?? 0}
                        </td>
                        <td className="py-1.5 text-right text-foreground">
                          {p.goals ?? 0}
                        </td>
                        <td className="py-1.5 text-right text-foreground">
                          {p.assists ?? 0}
                        </td>
                        <td className="py-1.5 text-right font-semibold text-foreground">
                          {p.points ?? 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </ScrollShadow>
              </Card.Content>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
