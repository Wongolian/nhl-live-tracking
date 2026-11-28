"use client";

import { getTeamPrimaryColor } from "../../lib/teams";

function sortSkaters(list = []) {
  return [...list].sort(
    (a, b) =>
      (b.points ?? 0) - (a.points ?? 0) ||
      (b.goals ?? 0) - (a.goals ?? 0) ||
      (b.assists ?? 0) - (a.assists ?? 0)
  );
}

export default function SkaterStatsTable({
  title,
  skaters = [],
  teamAbbrev,
}) {
  const sorted = sortSkaters(skaters);
  const brandColor = getTeamPrimaryColor(teamAbbrev, "#525252");

  return (
    <div
      style={{
        background: `linear-gradient(180deg, ${brandColor}14 0%, transparent 90px)`,
      }}
      className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 p-3 overflow-x-auto bg-white/60 dark:bg-neutral-900/60"
    >
      <h4 className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 mb-2">
        {title}
      </h4>
      <table className="w-full text-[11px] tabular-nums">
        <thead>
          <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400">
            <th className="py-1 text-left font-semibold">Player</th>
            <th className="py-1 text-right font-semibold">G</th>
            <th className="py-1 text-right font-semibold">A</th>
            <th className="py-1 text-right font-semibold">P</th>
            <th className="py-1 text-right font-semibold">+/-</th>
            <th className="py-1 text-right font-semibold">SOG</th>
            <th className="py-1 text-right font-semibold">TOI</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((p) => (
            <tr
              key={p.playerId}
              className="border-b border-neutral-100 dark:border-neutral-800/60 last:border-b-0"
            >
              <td className="py-1 pr-2 font-medium truncate max-w-[130px]">
                {p.name?.default}
              </td>
              <td className="py-1 text-right">{p.goals ?? 0}</td>
              <td className="py-1 text-right">{p.assists ?? 0}</td>
              <td className="py-1 text-right font-semibold">
                {p.points ?? 0}
              </td>
              <td className="py-1 text-right">{p.plusMinus ?? 0}</td>
              <td className="py-1 text-right">{p.sog ?? 0}</td>
              <td className="py-1 text-right text-neutral-500 dark:text-neutral-400">
                {p.toi ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}