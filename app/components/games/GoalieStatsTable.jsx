"use client";

import { getTeamPrimaryColor } from "../../lib/teams";

function formatSavePct(goalie) {
  const sa = goalie?.shotsAgainst ?? 0;
  if (!sa || goalie?.savePctg == null) return "--";
  if (goalie.savePctg >= 1) return "1.000";
  return `.${Math.round(goalie.savePctg * 1000)
    .toString()
    .padStart(3, "0")}`;
}

export default function GoalieStatsTable({
  title,
  goalies = [],
  teamAbbrev,
}) {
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
      {goalies.length === 0 ? (
        <p className="text-xs text-neutral-400">No goalie stats recorded</p>
      ) : (
        <table className="w-full text-[11px] tabular-nums">
          <thead>
            <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400">
              <th className="py-1.5 pr-2 text-left font-semibold">#</th>
              <th className="py-1.5 pr-2 text-left font-semibold">Goalies</th>
              <th className="py-1.5 px-1.5 text-right font-semibold">SA</th>
              <th className="py-1.5 px-1.5 text-right font-semibold">SV</th>
              <th className="py-1.5 px-1.5 text-right font-semibold">GA</th>
              <th className="py-1.5 px-1.5 text-right font-semibold">EV GA</th>
              <th className="py-1.5 px-1.5 text-right font-semibold">PP GA</th>
              <th className="py-1.5 px-1.5 text-right font-semibold">SH GA</th>
              <th className="py-1.5 px-1.5 text-right font-semibold">SV%</th>
              <th className="py-1.5 pl-1.5 text-right font-semibold">TOI</th>
            </tr>
          </thead>
          <tbody>
            {goalies.map((g) => (
              <tr
                key={g.playerId}
                className="border-b border-neutral-100 dark:border-neutral-800/60 last:border-b-0 hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40"
              >
                <td className="py-1.5 pr-2 text-left text-neutral-500 dark:text-neutral-400">
                  {g.sweaterNumber ?? "—"}
                </td>
                <td className="py-1.5 pr-2 text-left font-medium whitespace-nowrap">
                  <span>{g.name?.default}</span>
                  {g.decision && (
                    <span className="ml-1.5 rounded bg-neutral-200/80 dark:bg-neutral-800 px-1 py-0.5 text-[10px] font-semibold text-neutral-700 dark:text-neutral-300">
                      {g.decision}
                    </span>
                  )}
                </td>
                <td className="py-1.5 px-1.5 text-right">
                  {g.shotsAgainst ?? 0}
                </td>
                <td className="py-1.5 px-1.5 text-right">{g.saves ?? 0}</td>
                <td className="py-1.5 px-1.5 text-right">
                  {g.goalsAgainst ?? 0}
                </td>
                <td className="py-1.5 px-1.5 text-right text-neutral-600 dark:text-neutral-400">
                  {g.evenStrengthGoalsAgainst ?? 0}
                </td>
                <td className="py-1.5 px-1.5 text-right text-neutral-600 dark:text-neutral-400">
                  {g.powerPlayGoalsAgainst ?? 0}
                </td>
                <td className="py-1.5 px-1.5 text-right text-neutral-600 dark:text-neutral-400">
                  {g.shorthandedGoalsAgainst ?? 0}
                </td>
                <td className="py-1.5 px-1.5 text-right font-semibold">
                  {formatSavePct(g)}
                </td>
                <td className="py-1.5 pl-1.5 text-right text-neutral-500 dark:text-neutral-400">
                  {g.toi ?? "00:00"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}