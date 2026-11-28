"use client";

import { useState } from "react";
import { Button } from "@heroui/react";

function formatPlusMinus(val) {
  const n = Number(val ?? 0);
  if (n > 0) return `+${n}`;
  return String(n);
}

export default function RosterSeasonCard({
  skaterSeasonStats,
  awayTeam,
  homeTeam,
}) {
  const [selectedTeamId, setSelectedTeamId] = useState(awayTeam?.id);

  const skaters = skaterSeasonStats?.skaters ?? [];
  if (skaters.length === 0) return null;

  const activeTeamId = selectedTeamId ?? awayTeam?.id;
  const teamSkaters = skaters
    .filter((s) => s.teamId === activeTeamId)
    .sort((a, b) => (b.points ?? 0) - (a.points ?? 0));

  return (
    <section className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold tracking-tight">Roster</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Regular Season
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant={activeTeamId === awayTeam?.id ? "solid" : "bordered"}
            className="h-7 text-xs"
            onPress={() => setSelectedTeamId(awayTeam?.id)}
          >
            {awayTeam?.commonName?.default ?? awayTeam?.abbrev}
          </Button>
          <Button
            size="sm"
            variant={activeTeamId === homeTeam?.id ? "solid" : "bordered"}
            className="h-7 text-xs"
            onPress={() => setSelectedTeamId(homeTeam?.id)}
          >
            {homeTeam?.commonName?.default ?? homeTeam?.abbrev}
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[11px] tabular-nums">
          <thead>
            <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400">
              <th className="py-1.5 pr-2 text-left font-semibold">#</th>
              <th className="py-1.5 pr-2 text-left font-semibold">Player</th>
              <th className="py-1.5 px-1 text-center font-semibold">POS</th>
              <th className="py-1.5 px-1 text-right font-semibold">GP</th>
              <th className="py-1.5 px-1 text-right font-semibold">G</th>
              <th className="py-1.5 px-1 text-right font-semibold">A</th>
              <th className="py-1.5 px-1 text-right font-semibold">P</th>
              <th className="py-1.5 px-1 text-right font-semibold">+/-</th>
              <th className="py-1.5 px-1 text-right font-semibold">PIM</th>
              <th className="py-1.5 px-1 text-right font-semibold">PPG</th>
              <th className="py-1.5 px-1 text-right font-semibold">GWG</th>
              <th className="py-1.5 px-1 text-right font-semibold">S</th>
              <th className="py-1.5 px-1 text-right font-semibold">BLK</th>
              <th className="py-1.5 px-1 text-right font-semibold">HITS</th>
              <th className="py-1.5 pl-1 text-right font-semibold">TOI/GP</th>
            </tr>
          </thead>
          <tbody>
            {teamSkaters.map((p) => (
              <tr
                key={p.playerId}
                className="border-b border-neutral-100 dark:border-neutral-800/60 last:border-b-0"
              >
                <td className="py-1.5 pr-2 text-neutral-500 dark:text-neutral-400">
                  {p.sweaterNumber}
                </td>
                <td className="py-1.5 pr-2 font-semibold whitespace-nowrap">
                  {p.name?.default}
                </td>
                <td className="py-1.5 px-1 text-center text-neutral-500 dark:text-neutral-400">
                  {p.position}
                </td>
                <td className="py-1.5 px-1 text-right">{p.gamesPlayed ?? 0}</td>
                <td className="py-1.5 px-1 text-right">{p.goals ?? 0}</td>
                <td className="py-1.5 px-1 text-right">{p.assists ?? 0}</td>
                <td className="py-1.5 px-1 text-right font-bold">
                  {p.points ?? 0}
                </td>
                <td className="py-1.5 px-1 text-right">
                  {formatPlusMinus(p.plusMinus)}
                </td>
                <td className="py-1.5 px-1 text-right">{p.pim ?? 0}</td>
                <td className="py-1.5 px-1 text-right">
                  {p.powerPlayGoals ?? 0}
                </td>
                <td className="py-1.5 px-1 text-right">
                  {p.gameWinningGoals ?? 0}
                </td>
                <td className="py-1.5 px-1 text-right">{p.shots ?? 0}</td>
                <td className="py-1.5 px-1 text-right">
                  {p.blockedShots ?? 0}
                </td>
                <td className="py-1.5 px-1 text-right">{p.hits ?? 0}</td>
                <td className="py-1.5 pl-1 text-right text-neutral-500 dark:text-neutral-400">
                  {p.avgTimeOnIce ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}