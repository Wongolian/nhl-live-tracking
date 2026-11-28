"use client";

import { Avatar, Chip } from "@heroui/react";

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
        <section className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Skater Leaders ({contextLabel})
            </h3>
            <Chip size="sm" variant="soft">
              {awayTeam?.abbrev} vs {homeTeam?.abbrev}
            </Chip>
          </div>

          <div className="space-y-2">
            {skaterLeaders.map((item) => {
              const awayL = item.awayLeader;
              const homeL = item.homeLeader;
              return (
                <div
                  key={item.category}
                  className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg bg-neutral-50/80 dark:bg-neutral-950/50 p-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar className="size-8 shrink-0 bg-neutral-200 dark:bg-neutral-800">
                      <Avatar.Image
                        src={awayL?.headshot}
                        alt={awayL?.name?.default}
                      />
                      <Avatar.Fallback>{awayTeam?.abbrev}</Avatar.Fallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="font-semibold truncate">
                        {awayL?.name?.default}
                      </div>
                      <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        {awayTeam?.abbrev} • #{awayL?.sweaterNumber}
                      </div>
                    </div>
                    <span className="ml-auto font-extrabold tabular-nums text-sm">
                      {awayL?.value ?? 0}
                    </span>
                  </div>

                  <span className="px-2 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    {item.category}
                  </span>

                  <div className="flex items-center gap-2 min-w-0">
                    <span className="mr-auto font-extrabold tabular-nums text-sm">
                      {homeL?.value ?? 0}
                    </span>
                    <div className="min-w-0 text-right">
                      <div className="font-semibold truncate">
                        {homeL?.name?.default}
                      </div>
                      <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        #{homeL?.sweaterNumber} • {homeTeam?.abbrev}
                      </div>
                    </div>
                    <Avatar className="size-8 shrink-0 bg-neutral-200 dark:bg-neutral-800">
                      <Avatar.Image
                        src={homeL?.headshot}
                        alt={homeL?.name?.default}
                      />
                      <Avatar.Fallback>{homeTeam?.abbrev}</Avatar.Fallback>
                    </Avatar>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {goalieComp && (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { team: awayTeam, data: goalieComp.awayTeam },
            { team: homeTeam, data: goalieComp.homeTeam },
          ].map(({ team, data }) => (
            <div
              key={team?.abbrev}
              className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 p-3 space-y-2"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                  {team?.abbrev} Goalies
                </h4>
                {data?.teamTotals && (
                  <span className="text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
                    GAA {formatGaa(data.teamTotals.gaa)} • SV%{" "}
                    {formatSvPct(data.teamTotals.savePctg)}
                  </span>
                )}
              </div>

              <div className="space-y-1.5 text-xs">
                {(data?.leaders ?? []).map((g) => (
                  <div
                    key={g.playerId}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar className="size-6 shrink-0 bg-neutral-100 dark:bg-neutral-800">
                        <Avatar.Image
                          src={g.headshot}
                          alt={g.name?.default}
                        />
                        <Avatar.Fallback>{team?.abbrev}</Avatar.Fallback>
                      </Avatar>
                      <span className="font-medium truncate">
                        {g.name?.default}
                      </span>
                    </div>
                    <span className="tabular-nums text-neutral-600 dark:text-neutral-300 shrink-0">
                      {g.record} • {formatGaa(g.gaa)} GAA •{" "}
                      {formatSvPct(g.savePctg)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {(awayTopSkaters.length > 0 || homeTopSkaters.length > 0) && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            {
              label: `${awayTeam?.abbrev} Top Skaters (Season)`,
              list: awayTopSkaters,
            },
            {
              label: `${homeTeam?.abbrev} Top Skaters (Season)`,
              list: homeTopSkaters,
            },
          ].map((group) => (
            <div
              key={group.label}
              className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 p-3 overflow-x-auto"
            >
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2">
                {group.label}
              </h4>
              <table className="w-full text-[11px] tabular-nums">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400">
                    <th className="py-1 text-left font-semibold">Player</th>
                    <th className="py-1 text-right font-semibold">GP</th>
                    <th className="py-1 text-right font-semibold">G</th>
                    <th className="py-1 text-right font-semibold">A</th>
                    <th className="py-1 text-right font-semibold">P</th>
                  </tr>
                </thead>
                <tbody>
                  {group.list.map((p) => (
                    <tr
                      key={p.playerId}
                      className="border-b border-neutral-100 dark:border-neutral-800/60 last:border-b-0"
                    >
                      <td className="py-1 pr-2 font-medium truncate max-w-[130px]">
                        {p.name?.default}
                      </td>
                      <td className="py-1 text-right">{p.gamesPlayed ?? 0}</td>
                      <td className="py-1 text-right">{p.goals ?? 0}</td>
                      <td className="py-1 text-right">{p.assists ?? 0}</td>
                      <td className="py-1 text-right font-semibold">
                        {p.points ?? 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}