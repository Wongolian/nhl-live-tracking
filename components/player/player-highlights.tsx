import Image from "next/image";
import { Award } from "lucide-react";
import { formatPlusMinus, formatSavePct } from "@/lib/formatters";
import type { NhlPlayerLandingResponse } from "@/lib/nhl/types";

type Props = { player: NhlPlayerLandingResponse };

export function RecentForm({ player }: Props) {
  const totals = player.recentTotals;
  const count = player.last5Games?.length;
  if (!totals || !count) return null;

  const stats: [string, string | number | undefined][] =
    player.position === "G"
      ? [
          ["Record", totals.record],
          ["Saves", totals.saves],
          ["Shots against", totals.shotsAgainst],
          ["Save %", formatSavePct(totals.savePctg, totals.shotsAgainst)],
          ["Shutouts", totals.shutouts],
        ]
      : [
          ["Goals", totals.goals],
          ["Assists", totals.assists],
          ["Points", totals.points],
          ["Shots", totals.shots],
          [
            "+/−",
            totals.plusMinus == null
              ? undefined
              : formatPlusMinus(totals.plusMinus),
          ],
        ];

  return (
    <section className="mb-6 flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:gap-8 sm:px-6">
      <h2 className="text-base font-semibold text-balance text-foreground">
        {count === 1 ? "Last Game" : `Last ${count} Games`}
      </h2>
      <dl className="grid flex-1 grid-cols-5 gap-2 text-center tabular-nums">
        {stats.map(([label, value]) => (
          <div
            key={label}
            className="border-l border-border first:border-0 sm:first:border-l"
          >
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-lg font-semibold text-foreground">
              {value ?? "—"}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function PlayerHistory({
  player,
  isDark,
}: Props & { isDark: boolean }) {
  return (
    <div className="space-y-6">
      {player.awards?.length ? (
        <section>
          <h2 className="mb-3 text-xl font-semibold text-foreground">Awards</h2>
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {player.awards.map((award) => {
              const logo = (isDark && award.logos?.dark) || award.logos?.light;
              const years =
                award.years ??
                award.seasons?.flatMap((s) =>
                  s.seasonId ? [s.seasonId % 10000] : []
                );
              return (
                <li
                  key={award.trophy?.default}
                  className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4"
                >
                  {logo ? (
                    <Image
                      unoptimized
                      loading="lazy"
                      src={logo}
                      width={64}
                      height={80}
                      alt=""
                      className="h-20 w-16 shrink-0 object-contain"
                    />
                  ) : (
                    <Award
                      aria-hidden="true"
                      className="size-8 shrink-0 text-amber-500"
                    />
                  )}
                  <div className="min-w-0">
                    <h3 className="font-semibold text-balance text-foreground">
                      {award.trophy?.default}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {award.description}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-primary tabular-nums">
                      {years?.join(" · ")}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {player.biography && (
        <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
          <div className="mx-auto max-w-prose">
            <h2 className="mb-4 text-xl font-semibold text-foreground">
              Biography
            </h2>
            <p className="leading-relaxed whitespace-pre-line wrap-anywhere text-foreground/90">
              {player.biography}
            </p>
            <p className="mt-5 text-sm text-muted-foreground">
              Biography by NHL.com
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
