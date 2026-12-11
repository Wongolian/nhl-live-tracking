"use client";

import { Avatar, Card, Separator } from "@heroui/react";
import { getTeamBarColor } from "../../../lib/teams";
import { useIsDarkTheme } from "../../../lib/useThemeState";

export default function PlayersToWatchCard({
  skaterComparison,
  awayTeam,
  homeTeam,
}) {
  const isDark = useIsDarkTheme();
  const leaders = skaterComparison?.leaders ?? [];
  if (leaders.length === 0) return null;

  const awayColor = getTeamBarColor(awayTeam?.abbrev, isDark);
  const homeColor = getTeamBarColor(homeTeam?.abbrev, isDark);

  const contextLabel =
    skaterComparison?.contextLabel?.replaceAll("_", " ") ?? "Last 5 games";

  return (
    <Card className="gap-4">
      <Card.Header className="flex-row items-baseline justify-between gap-2">
        <div>
          <Card.Title className="text-base font-semibold tracking-tight">
            Players to watch
          </Card.Title>
          <Card.Description className="text-xs capitalize">
            {contextLabel}
          </Card.Description>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold text-muted">
          <span>{awayTeam?.abbrev}</span>
          <span>{homeTeam?.abbrev}</span>
        </div>
      </Card.Header>

      <Separator />

      <Card.Content className="gap-4">
        {leaders.map((row) => {
          const awayL = row.awayLeader;
          const homeL = row.homeLeader;
          const awayVal = Number(awayL?.value ?? 0);
          const homeVal = Number(homeL?.value ?? 0);
          const total = awayVal + homeVal;
          const awayPct =
            total > 0 ? Number(((awayVal / total) * 100).toFixed(2)) : 0;
          const homePct = total > 0 ? Number((100 - awayPct).toFixed(2)) : 0;

          return (
            <div key={row.category} className="space-y-2">
              <div className="text-center text-xs font-medium capitalize text-muted sm:hidden">
                {row.category}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
                {/* Away Leader */}
                <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                  <Avatar size="sm" className="shrink-0 bg-surface-secondary sm:size-10">
                    <Avatar.Image
                      src={awayL?.headshot}
                      alt={awayL?.name?.default}
                      loading="lazy"
                    />
                    <Avatar.Fallback>{awayTeam?.abbrev}</Avatar.Fallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] sm:text-xs leading-tight text-muted">
                      {awayL?.firstName?.default}
                    </div>
                    <div className="truncate text-xs sm:text-sm font-semibold leading-tight text-foreground">
                      {awayL?.lastName?.default ?? awayL?.name?.default}
                    </div>
                    <div className="truncate text-[10px] sm:text-[11px] leading-tight text-muted">
                      #{awayL?.sweaterNumber} • {awayL?.positionCode}
                    </div>
                  </div>
                  <span className="ml-auto shrink-0 text-base sm:text-xl font-bold tabular-nums text-foreground">
                    {awayVal}
                  </span>
                </div>

                {/* Category Label (sm+) */}
                <div className="hidden sm:block px-2 text-center">
                  <span className="text-xs font-medium capitalize text-muted">
                    {row.category}
                  </span>
                </div>

                {/* Home Leader */}
                <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                  <span className="mr-auto shrink-0 text-base sm:text-xl font-bold tabular-nums text-foreground">
                    {homeVal}
                  </span>
                  <div className="min-w-0 flex-1 text-right">
                    <div className="truncate text-[11px] sm:text-xs leading-tight text-muted">
                      {homeL?.firstName?.default}
                    </div>
                    <div className="truncate text-xs sm:text-sm font-semibold leading-tight text-foreground">
                      {homeL?.lastName?.default ?? homeL?.name?.default}
                    </div>
                    <div className="truncate text-[10px] sm:text-[11px] leading-tight text-muted">
                      #{homeL?.sweaterNumber} • {homeL?.positionCode}
                    </div>
                  </div>
                  <Avatar size="sm" className="shrink-0 bg-surface-secondary sm:size-10">
                    <Avatar.Image
                      src={homeL?.headshot}
                      alt={homeL?.name?.default}
                      loading="lazy"
                    />
                    <Avatar.Fallback>{homeTeam?.abbrev}</Avatar.Fallback>
                  </Avatar>
                </div>
              </div>

              {/* Tug-of-war Split Bar */}
              <div
                aria-hidden="true"
                className="relative flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-surface-secondary"
              >
                {awayPct > 0 && (
                  <div
                    className="h-full transition-all motion-reduce:transition-none"
                    style={{ width: `${awayPct}%`, backgroundColor: awayColor }}
                  />
                )}
                {homePct > 0 && (
                  <div
                    className="h-full transition-all motion-reduce:transition-none"
                    style={{ width: `${homePct}%`, backgroundColor: homeColor }}
                  />
                )}
                <span className="pointer-events-none absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-surface/80" />
              </div>
            </div>
          );
        })}
      </Card.Content>
    </Card>
  );
}
