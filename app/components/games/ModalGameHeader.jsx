"use client";

import Link from "next/link";
import { Avatar, Button } from "@heroui/react";
import { getTeamPrimaryColor } from "../../lib/teams";

function formatShortDate(dateStr, startTimeUTC) {
  const source = startTimeUTC || dateStr;
  if (!source) return "";
  const d = new Date(source);
  if (Number.isNaN(d.getTime())) return String(dateStr ?? "");
  return new Intl.DateTimeFormat(undefined, {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  }).format(d);
}

function getHeaderStatus(gameInfo, boxscore, landing) {
  const src = boxscore ?? landing ?? gameInfo ?? {};
  const state = src.gameState;
  if (state === "FUT" || state === "PRE") {
    if (!src.startTimeUTC) return "UPCOMING";
    const d = new Date(src.startTimeUTC);
    if (Number.isNaN(d.getTime())) return "UPCOMING";
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(d);
  }

  const period = src.period ?? src.periodDescriptor?.number;
  const clock = src.clock ?? {};
  const periodMap = { 1: "1ST", 2: "2ND", 3: "3RD", 4: "OT", 5: "SO" };
  const pLabel = periodMap[period];

  if (!clock.running && clock.timeRemaining === "00:00" && pLabel) {
    if (period === 1 || period === 2) return `END ${pLabel}`;
    const lastType =
      src.gameOutcome?.lastPeriodType ?? src.periodDescriptor?.periodType;
    return lastType && lastType !== "REG" ? `FINAL/${lastType}` : "FINAL";
  }

  if (clock.inIntermission) return "INT";
  if (pLabel) {
    return clock.timeRemaining ? `${clock.timeRemaining} ${pLabel}` : pLabel;
  }
  return state ?? "FINAL";
}

export default function ModalGameHeader({
  gameId,
  gameInfo,
  boxscore,
  landing,
  awayTeam,
  homeTeam,
  isUpcoming,
  onClose,
}) {
  const awayColor = getTeamPrimaryColor(awayTeam?.abbrev, "#6F263D");
  const homeColor = getTeamPrimaryColor(homeTeam?.abbrev, "#154734");

  const statusText = getHeaderStatus(gameInfo, boxscore, landing);
  const dateText = formatShortDate(
    boxscore?.gameDate ?? landing?.gameDate ?? gameInfo?.gameDate,
    boxscore?.startTimeUTC ?? landing?.startTimeUTC ?? gameInfo?.startTimeUTC
  );
  const venueText =
    boxscore?.venue?.default ??
    landing?.venue?.default ??
    gameInfo?.venue?.default ??
    "NHL Gamecenter";

  const awayCity =
    awayTeam?.placeName?.default ??
    awayTeam?.placeNameWithPreposition?.default ??
    "";
  const awayName = awayTeam?.commonName?.default ?? awayTeam?.abbrev ?? "";

  const homeCity =
    homeTeam?.placeName?.default ??
    homeTeam?.placeNameWithPreposition?.default ??
    "";
  const homeName = homeTeam?.commonName?.default ?? homeTeam?.abbrev ?? "";

  return (
    <div className="space-y-2.5">
      {/* Top utility bar: Venue + Full Preview / Close */}
      <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
        <span className="truncate font-medium">{venueText}</span>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href={`/game/${gameId}/preview`}
            className="inline-flex h-7 items-center rounded-lg bg-neutral-900 dark:bg-white px-2.5 text-[11px] font-semibold text-white dark:text-neutral-950 hover:opacity-90 transition"
          >
            Full Preview →
          </Link>
          <Button
            size="sm"
            variant="bordered"
            className="h-7 text-xs"
            onPress={onClose}
          >
            Close
          </Button>
        </div>
      </div>

      {/* NHL-style banner with extended solid angled team blocks */}
      <div className="relative overflow-hidden rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-100/90 dark:bg-neutral-950/70">
        {/* Left angled solid team block */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-36 sm:w-90 opacity-90 dark:opacity-35"
          style={{
            backgroundColor: awayColor,
            clipPath: "polygon(0 0, 100% 0, 76% 100%, 0 100%)",
          }}
        />

        {/* Right angled solid team block */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-36 sm:w-90 opacity-90 dark:opacity-35"
          style={{
            backgroundColor: homeColor,
            clipPath: "polygon(24% 0, 100% 0, 100% 100%, 0 100%)",
          }}
        />

        <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 px-4 sm:px-8 py-3">
          {/* Away Team */}
          <div className="flex items-center justify-end sm:justify-start gap-2.5 sm:gap-3 min-w-0">
            <Avatar className="size-10 sm:size-12 shrink-0 bg-white dark:bg-neutral-900 ring-1 ring-black/10 dark:ring-white/10">
              <Avatar.Image src={awayTeam?.logo} alt={awayTeam?.abbrev} />
              <Avatar.Fallback className="text-xs font-bold">
                {awayTeam?.abbrev}
              </Avatar.Fallback>
            </Avatar>

            <div className="min-w-0">
              {awayCity && (
                <div className="text-[10px] sm:text-[11px] leading-tight text-neutral-500 dark:text-neutral-400 truncate">
                  {awayCity}
                </div>
              )}
              <div className="text-sm sm:text-base font-extrabold tracking-tight leading-tight truncate">
                {awayName}
              </div>
              {!isUpcoming && awayTeam?.sog != null && (
                <div className="text-[11px] font-medium tabular-nums text-neutral-500 dark:text-neutral-400">
                  SOG: {awayTeam.sog}
                </div>
              )}
            </div>

            {!isUpcoming && (
              <span className="ml-auto text-2xl sm:text-3xl font-black tabular-nums tracking-tight text-neutral-900 dark:text-white">
                {awayTeam?.score ?? 0}
              </span>
            )}
          </div>

          {/* Center Status & Date */}
          <div className="flex flex-col items-center justify-center px-2 text-center shrink-0">
            <span className="rounded bg-neutral-200/90 dark:bg-neutral-800 px-2 py-0.5 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
              {statusText}
            </span>
            {dateText && (
              <span className="mt-1 text-[10px] sm:text-[11px] font-medium tabular-nums text-neutral-500 dark:text-neutral-400">
                {dateText}
              </span>
            )}
          </div>

          {/* Home Team */}
          <div className="flex items-center justify-start sm:justify-end gap-2.5 sm:gap-3 min-w-0">
            {!isUpcoming && (
              <span className="mr-auto text-2xl sm:text-3xl font-black tabular-nums tracking-tight text-neutral-900 dark:text-white">
                {homeTeam?.score ?? 0}
              </span>
            )}

            <div className="min-w-0 text-right">
              {homeCity && (
                <div className="text-[10px] sm:text-[11px] leading-tight text-neutral-500 dark:text-neutral-400 truncate">
                  {homeCity}
                </div>
              )}
              <div className="text-sm sm:text-base font-extrabold tracking-tight leading-tight truncate">
                {homeName}
              </div>
              {!isUpcoming && homeTeam?.sog != null && (
                <div className="text-[11px] font-medium tabular-nums text-neutral-500 dark:text-neutral-400">
                  SOG: {homeTeam.sog}
                </div>
              )}
            </div>

            <Avatar className="size-10 sm:size-12 shrink-0 bg-white dark:bg-neutral-900 ring-1 ring-black/10 dark:ring-white/10">
              <Avatar.Image src={homeTeam?.logo} alt={homeTeam?.abbrev} />
              <Avatar.Fallback className="text-xs font-bold">
                {homeTeam?.abbrev}
              </Avatar.Fallback>
            </Avatar>
          </div>
        </div>
      </div>
    </div>
  );
}