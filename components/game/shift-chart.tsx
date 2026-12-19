"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatSecondsToToi, parseToiSeconds } from "@/lib/formatters";
import { formatPeriodLabel } from "@/lib/gameStatus";
import type {
  NhlPlayByPlayResponse,
  NhlShiftEntry,
  NhlTeamSummary,
} from "@/lib/nhl";
import { getTeamBarColor, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

interface PlayerShiftRow {
  playerId: number;
  name: string;
  shifts: { startSec: number; endSec: number; durationSec: number }[];
  totalSec: number;
}

export function ShiftChart({
  shifts,
  playByPlay,
  awayTeam,
  homeTeam,
}: {
  shifts: NhlShiftEntry[];
  playByPlay?: NhlPlayByPlayResponse | null;
  awayTeam?: NhlTeamSummary | null;
  homeTeam?: NhlTeamSummary | null;
}) {
  const isDark = useIsDarkTheme();
  const [selectedSide, setSelectedSide] = useState<"away" | "home">("away");
  const [selectedPeriod, setSelectedPeriod] = useState<number>(1);

  const periods = useMemo(() => {
    const set = new Set<number>();
    for (const s of shifts) {
      if (s.period > 0) set.add(s.period);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [shifts]);

  const effectivePeriod = periods.includes(selectedPeriod)
    ? selectedPeriod
    : (periods[0] ?? 1);

  const activeTeam = selectedSide === "away" ? awayTeam : homeTeam;
  const activeColor = getTeamBarColor(activeTeam?.abbrev, isDark, "#3b82f6");
  const awayLogo =
    getTeamLogoUrl(awayTeam?.abbrev, isDark ? "dark" : "light") ||
    awayTeam?.logo;
  const homeLogo =
    getTeamLogoUrl(homeTeam?.abbrev, isDark ? "dark" : "light") ||
    homeTeam?.logo;

  const periodLengthSec = useMemo(() => {
    if (effectivePeriod <= 3) return 1200;
    let maxEnd = 0;
    for (const s of shifts) {
      if (s.period === effectivePeriod) {
        const end = parseToiSeconds(s.endTime);
        if (end > maxEnd) maxEnd = end;
      }
    }
    // Regular-season OT caps at 5:00 (300s); playoff OT periods run 20:00 (1200s)
    const isPlayoff = playByPlay?.gameType === 3;
    if (isPlayoff || maxEnd > 300) {
      return Math.max(1200, maxEnd);
    }
    return 300;
  }, [effectivePeriod, shifts, playByPlay?.gameType]);

  const playerRows = useMemo<PlayerShiftRow[]>(() => {
    const map = new Map<number, PlayerShiftRow>();
    for (const s of shifts) {
      // NHL shiftcharts endpoint mixes goal/event rows into shifts[]; typeCode 517 marks actual ice-time shifts
      if (s.typeCode !== 517) continue; // 517 = standard shift
      if (s.period !== effectivePeriod) continue;
      if (activeTeam?.id && s.teamId !== activeTeam.id) continue;
      if (!activeTeam?.id && s.teamAbbrev !== activeTeam?.abbrev) continue;

      const startSec = parseToiSeconds(s.startTime);
      const endSec = parseToiSeconds(s.endTime);
      const dur = Math.max(0, endSec - startSec);
      if (dur <= 0) continue;

      if (!map.has(s.playerId)) {
        map.set(s.playerId, {
          playerId: s.playerId,
          name: `${s.firstName} ${s.lastName}`.trim(),
          shifts: [],
          totalSec: 0,
        });
      }
      const entry = map.get(s.playerId)!;
      entry.shifts.push({ startSec, endSec, durationSec: dur });
      entry.totalSec += dur;
    }

    return Array.from(map.values()).sort((a, b) => b.totalSec - a.totalSec);
  }, [shifts, effectivePeriod, activeTeam]);

  const periodGoals = useMemo(() => {
    return (playByPlay?.plays ?? [])
      .filter(
        (p) =>
          p.typeDescKey === "goal" &&
          p.periodDescriptor?.number === effectivePeriod &&
          p.periodDescriptor?.periodType !== "SO"
      )
      .map((p) => ({
        eventId: p.eventId,
        sec: parseToiSeconds(p.timeInPeriod),
        isForActiveTeam: p.details?.eventOwnerTeamId === activeTeam?.id,
        time: p.timeInPeriod ?? "",
      }));
  }, [playByPlay?.plays, effectivePeriod, activeTeam?.id]);

  if (shifts.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Shift chart data isn&apos;t available for this game yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="gap-3 pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-bold">
              Shift chart &amp; ice time
            </CardTitle>
            <CardDescription className="mt-0.5">
              Every player shift plotted across the period • Vertical lines mark
              goals
            </CardDescription>
          </div>

          <div
            role="group"
            aria-label="Select team shifts"
            className="inline-grid w-full grid-cols-2 rounded-xl border border-border bg-muted/60 p-1 sm:w-auto sm:min-w-65"
          >
            {[
              { side: "away" as const, team: awayTeam, logo: awayLogo },
              { side: "home" as const, team: homeTeam, logo: homeLogo },
            ].map(({ side, team, logo }) => {
              const active = selectedSide === side;
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => setSelectedSide(side)}
                  className={cn(
                    "inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors",
                    active
                      ? "bg-foreground text-background shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {logo && (
                    <Image
                      src={logo}
                      alt=""
                      width={15}
                      height={15}
                      unoptimized
                      className="size-3.5 object-contain"
                    />
                  )}
                  <span className="truncate">
                    {team?.commonName?.default ?? team?.abbrev}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Period selector */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {periods.map((p) => {
              const label =
                p <= 3
                  ? formatPeriodLabel(null, p, "long")
                  : formatPeriodLabel({ number: p, periodType: "OT" }, p, "short");
              return (
                <Button
                  key={p}
                  type="button"
                  size="xs"
                  variant={effectivePeriod === p ? "default" : "outline"}
                  onClick={() => setSelectedPeriod(p)}
                >
                  {label}
                </Button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-[0.6875rem] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-0.5 bg-success" />
              Goal for
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-0.5 bg-destructive" />
              Goal against
            </span>
          </div>
        </div>
      </CardHeader>

      <Separator />

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <div className="min-w-135 divide-y divide-border/60">
            {/* Time axis header */}
            <div className="grid grid-cols-[150px_1fr_76px] items-center gap-3 bg-muted/35 px-4 py-1.5 text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
              <span>Player</span>
              <div className="flex items-center justify-between tabular-nums">
                <span>0:00</span>
                <span>{formatSecondsToToi(Math.round(periodLengthSec * 0.25))}</span>
                <span>{formatSecondsToToi(Math.round(periodLengthSec * 0.5))}</span>
                <span>{formatSecondsToToi(Math.round(periodLengthSec * 0.75))}</span>
                <span>{formatSecondsToToi(periodLengthSec)}</span>
              </div>
              <span className="text-right">TOI / SHF</span>
            </div>

            {playerRows.map((row) => (
              <div
                key={row.playerId}
                className="grid grid-cols-[150px_1fr_76px] items-center gap-3 px-4 py-2 text-xs hover:bg-muted/35"
              >
                <Link
                  href={`/player/${row.playerId}`}
                  className="truncate font-semibold text-foreground hover:text-primary hover:underline"
                >
                  {row.name}
                </Link>

                {/* Shift timeline bar */}
                <div className="relative h-4 w-full rounded bg-muted/55">
                  {row.shifts.map((sh, idx) => {
                    const leftPct = Math.min(
                      100,
                      (sh.startSec / periodLengthSec) * 100
                    );
                    const widthPct = Math.max(
                      0.8,
                      Math.min(
                        100 - leftPct,
                        (sh.durationSec / periodLengthSec) * 100
                      )
                    );
                    return (
                      <div
                        key={idx}
                        title={`${formatSecondsToToi(sh.startSec)} – ${formatSecondsToToi(sh.endSec)} (${sh.durationSec}s)`}
                        className="absolute top-0.5 bottom-0.5 rounded-[3px] opacity-85 transition-opacity hover:opacity-100"
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          backgroundColor: activeColor,
                        }}
                      />
                    );
                  })}

                  {/* Vertical goal overlay lines */}
                  {periodGoals.map((g) => {
                    const leftPct = Math.min(
                      100,
                      (g.sec / periodLengthSec) * 100
                    );
                    return (
                      <div
                        key={g.eventId}
                        title={`Goal at ${g.time}`}
                        style={{ left: `${leftPct}%` }}
                        className={cn(
                          "pointer-events-none absolute -top-1 -bottom-1 w-0.5",
                          g.isForActiveTeam ? "bg-success" : "bg-destructive"
                        )}
                      />
                    );
                  })}
                </div>

                <div className="text-right text-[0.6875rem] tabular-nums text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    {formatSecondsToToi(row.totalSec)}
                  </span>{" "}
                  / {row.shifts.length}
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
