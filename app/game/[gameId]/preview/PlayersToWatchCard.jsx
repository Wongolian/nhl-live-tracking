"use client";

import { Avatar } from "@heroui/react";

export default function PlayersToWatchCard({
  skaterComparison,
  awayTeam,
  homeTeam,
}) {
  const leaders = skaterComparison?.leaders ?? [];
  if (leaders.length === 0) return null;

  const contextLabel =
    skaterComparison?.contextLabel?.replaceAll("_", " ") ?? "Last 5 Games";

  return (
    <section className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 sm:p-5 space-y-4">
      <div className="flex items-baseline justify-between gap-2 border-b border-neutral-200/80 dark:border-neutral-800 pb-2.5">
        <div>
          <h2 className="text-base font-extrabold tracking-tight">
            Players to Watch
          </h2>
          <p className="text-xs capitalize text-neutral-500 dark:text-neutral-400">
            {contextLabel}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-bold text-neutral-500 dark:text-neutral-400">
          <span>{awayTeam?.abbrev}</span>
          <span>{homeTeam?.abbrev}</span>
        </div>
      </div>

      <div className="space-y-4">
        {leaders.map((row) => {
          const awayL = row.awayLeader;
          const homeL = row.homeLeader;
          const awayVal = Number(awayL?.value ?? 0);
          const homeVal = Number(homeL?.value ?? 0);
          const total = Math.max(awayVal + homeVal, 1);
          const awayPct = Math.round((awayVal / total) * 100);
          const homePct = 100 - awayPct;

          return (
            <div key={row.category} className="space-y-1.5">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
                {/* Away Leader */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar className="size-10 sm:size-11 shrink-0 bg-neutral-100 dark:bg-neutral-800 ring-1 ring-neutral-200 dark:ring-neutral-700">
                    <Avatar.Image
                      src={awayL?.headshot}
                      alt={awayL?.name?.default}
                    />
                    <Avatar.Fallback>{awayTeam?.abbrev}</Avatar.Fallback>
                  </Avatar>
                  <div className="min-w-0">
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-tight">
                      {awayL?.firstName?.default}
                    </div>
                    <div className="text-xs sm:text-sm font-bold truncate leading-tight">
                      {awayL?.lastName?.default ?? awayL?.name?.default}
                    </div>
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-tight">
                      #{awayL?.sweaterNumber} • {awayL?.positionCode}
                    </div>
                  </div>
                  <span className="ml-auto text-lg sm:text-xl font-black tabular-nums">
                    {awayVal}
                  </span>
                </div>

                {/* Category Label */}
                <div className="px-2 text-center">
                  <span className="text-xs font-semibold capitalize text-neutral-500 dark:text-neutral-400">
                    {row.category}
                  </span>
                </div>

                {/* Home Leader */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="mr-auto text-lg sm:text-xl font-black tabular-nums">
                    {homeVal}
                  </span>
                  <div className="min-w-0 text-right">
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-tight">
                      {homeL?.firstName?.default}
                    </div>
                    <div className="text-xs sm:text-sm font-bold truncate leading-tight">
                      {homeL?.lastName?.default ?? homeL?.name?.default}
                    </div>
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-tight">
                      #{homeL?.sweaterNumber} • {homeL?.positionCode}
                    </div>
                  </div>
                  <Avatar className="size-10 sm:size-11 shrink-0 bg-neutral-100 dark:bg-neutral-800 ring-1 ring-neutral-200 dark:ring-neutral-700">
                    <Avatar.Image
                      src={homeL?.headshot}
                      alt={homeL?.name?.default}
                    />
                    <Avatar.Fallback>{homeTeam?.abbrev}</Avatar.Fallback>
                  </Avatar>
                </div>
              </div>

              {/* Split Bar */}
              <div className="grid grid-cols-2 gap-1 h-1.5 rounded-full overflow-hidden bg-neutral-100 dark:bg-neutral-800">
                <div className="flex justify-end bg-neutral-200/70 dark:bg-neutral-800">
                  <div
                    className="h-full bg-neutral-900 dark:bg-neutral-200 transition-all"
                    style={{ width: `${awayPct}%` }}
                  />
                </div>
                <div className="flex justify-start bg-neutral-200/70 dark:bg-neutral-800">
                  <div
                    className="h-full bg-neutral-900 dark:bg-neutral-200 transition-all"
                    style={{ width: `${homePct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}