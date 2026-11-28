"use client";

import { Avatar } from "@heroui/react";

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

function TeamGoalieBlock({ team, block }) {
  if (!block) return null;
  const totals = block.teamTotals;
  const leaders = block.leaders ?? [];

  return (
    <div className="space-y-3 pt-3 first:pt-0 border-t first:border-t-0 border-neutral-100 dark:border-neutral-800">
      <div className="grid grid-cols-[1fr_repeat(4,minmax(56px,auto))] items-center gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Avatar className="size-7 shrink-0 bg-neutral-100 dark:bg-neutral-800">
            <Avatar.Image src={team?.logo} alt={team?.abbrev} />
            <Avatar.Fallback>{team?.abbrev}</Avatar.Fallback>
          </Avatar>
          <span className="font-bold truncate">{team?.commonName?.default}</span>
        </div>

        <div className="text-center">
          <div className="font-extrabold tabular-nums">{totals?.record ?? "—"}</div>
          <div className="text-[10px] uppercase text-neutral-400">W-L-OT</div>
        </div>
        <div className="text-center">
          <div className="font-extrabold tabular-nums">
            {formatGaa(totals?.gaa)}
          </div>
          <div className="text-[10px] uppercase text-neutral-400">GAA</div>
        </div>
        <div className="text-center">
          <div className="font-extrabold tabular-nums">
            {formatSvPct(totals?.savePctg)}
          </div>
          <div className="text-[10px] uppercase text-neutral-400">SV%</div>
        </div>
        <div className="text-center">
          <div className="font-extrabold tabular-nums">
            {totals?.shutouts ?? 0}
          </div>
          <div className="text-[10px] uppercase text-neutral-400">SO</div>
        </div>
      </div>

      <div className="space-y-2 pl-1">
        {leaders.map((g) => (
          <div
            key={g.playerId}
            className="grid grid-cols-[1fr_repeat(4,minmax(56px,auto))] items-center gap-2 text-xs"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar className="size-8 shrink-0 bg-neutral-100 dark:bg-neutral-800">
                <Avatar.Image src={g.headshot} alt={g.name?.default} />
                <Avatar.Fallback>{team?.abbrev}</Avatar.Fallback>
              </Avatar>
              <div className="min-w-0">
                <div className="font-semibold truncate">{g.name?.default}</div>
                <div className="text-[10px] text-neutral-400">
                  #{g.sweaterNumber}
                </div>
              </div>
            </div>

            <div className="text-center tabular-nums font-medium">
              {g.record ?? "—"}
            </div>
            <div className="text-center tabular-nums font-medium">
              {formatGaa(g.gaa)}
            </div>
            <div className="text-center tabular-nums font-medium">
              {formatSvPct(g.savePctg)}
            </div>
            <div className="text-center tabular-nums font-medium">
              {g.shutouts ?? 0}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function GoaltendingCard({
  goalieComparison,
  awayTeam,
  homeTeam,
}) {
  if (!goalieComparison) return null;

  return (
    <section className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 sm:p-5 space-y-3">
      <div>
        <h2 className="text-base font-extrabold tracking-tight">Goaltending</h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Regular Season
        </p>
      </div>

      <TeamGoalieBlock team={awayTeam} block={goalieComparison.awayTeam} />
      <TeamGoalieBlock team={homeTeam} block={goalieComparison.homeTeam} />
    </section>
  );
}