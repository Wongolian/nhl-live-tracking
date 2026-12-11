"use client";

import NextLink from "next/link";
import {
  Avatar,
  Chip,
  CloseButton,
  Modal,
  Surface,
  buttonVariants,
} from "@heroui/react";
import LocalDateTime from "../common/LocalDateTime";
import { getTeamLogoUrl, getTeamPrimaryColor } from "../../lib/teams";
import { useIsDarkTheme } from "../../lib/useThemeState";

const TIME_OPTIONS = {
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
};

const DATE_OPTIONS = {
  month: "2-digit",
  day: "2-digit",
  year: "numeric",
};

function getStaticHeaderStatus(gameInfo, boxscore, landing) {
  const src = boxscore ?? landing ?? gameInfo ?? {};
  const state = src.gameState;
  if (state === "FUT" || state === "PRE") {
    return null;
  }

  if (state === "OFF" || state === "FINAL") {
    const lastType =
      src.gameOutcome?.lastPeriodType ?? src.periodDescriptor?.periodType;
    return lastType && lastType !== "REG" ? `FINAL/${lastType}` : "FINAL";
  }

  const period = src.period ?? src.periodDescriptor?.number;
  const clock = src.clock ?? {};
  const periodMap = { 1: "1st", 2: "2nd", 3: "3rd", 4: "OT", 5: "SO" };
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
  const isDark = useIsDarkTheme();
  const awayColor = getTeamPrimaryColor(awayTeam?.abbrev, "#6F263D");
  const homeColor = getTeamPrimaryColor(homeTeam?.abbrev, "#154734");
  const awayLogo =
    getTeamLogoUrl(awayTeam?.abbrev, isDark ? "dark" : "light") ||
    awayTeam?.logo;
  const homeLogo =
    getTeamLogoUrl(homeTeam?.abbrev, isDark ? "dark" : "light") ||
    homeTeam?.logo;

  const src = boxscore ?? landing ?? gameInfo ?? {};
  const isLive = src.gameState === "LIVE" || src.gameState === "CRIT";

  const staticStatusText = getStaticHeaderStatus(gameInfo, boxscore, landing);
  const startTimeUTC =
    boxscore?.startTimeUTC ?? landing?.startTimeUTC ?? gameInfo?.startTimeUTC;
  const fallbackDate =
    boxscore?.gameDate ?? landing?.gameDate ?? gameInfo?.gameDate ?? "";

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
    <div className="min-w-0 space-y-2.5 sm:space-y-3">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <Modal.Heading className="min-w-0 truncate text-xs sm:text-sm font-medium text-muted">
          {venueText}
        </Modal.Heading>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <NextLink
            href={`/game/${gameId}/preview`}
            prefetch={true}
            className={buttonVariants({ size: "sm", variant: "primary" })}
          >
            <span className="sm:hidden">Preview</span>
            <span className="hidden sm:inline">Full preview →</span>
          </NextLink>
          <CloseButton
            aria-label="Close game details"
            onPress={onClose}
          />
        </div>
      </div>

      <Surface
        variant="secondary"
        className="relative overflow-hidden rounded-2xl border border-border"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-24 sm:w-80 opacity-20"
          style={{
            backgroundColor: awayColor,
            clipPath: "polygon(0 0, 100% 0, 76% 100%, 0 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-24 sm:w-80 opacity-20"
          style={{
            backgroundColor: homeColor,
            clipPath: "polygon(24% 0, 100% 0, 100% 100%, 0 100%)",
          }}
        />

        {/* Compact Mobile Layout (< sm): stacked team crests + centered scoreline */}
        <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 px-2.5 py-3 sm:hidden">
          <div className="flex min-w-0 flex-col items-center gap-1 text-center">
            <Avatar size="md" className="shrink-0 bg-surface">
              <Avatar.Image src={awayLogo} alt={awayTeam?.abbrev} />
              <Avatar.Fallback className="text-xs font-bold">
                {awayTeam?.abbrev}
              </Avatar.Fallback>
            </Avatar>
            <span className="truncate text-xs font-bold tracking-tight text-foreground">
              {awayTeam?.abbrev ?? awayName}
            </span>
            {!isUpcoming && awayTeam?.sog != null && (
              <span className="text-[10px] font-medium tabular-nums text-muted">
                SOG {awayTeam.sog}
              </span>
            )}
          </div>

          <div className="flex shrink-0 flex-col items-center justify-center px-1 text-center">
            {!isUpcoming && (
              <div className="mb-1 flex items-center gap-1.5 text-2xl font-extrabold tabular-nums tracking-tight text-foreground">
                <span>{awayTeam?.score ?? 0}</span>
                <span className="text-sm font-semibold text-muted">–</span>
                <span>{homeTeam?.score ?? 0}</span>
              </div>
            )}
            <Chip
              size="sm"
              color={isLive ? "danger" : "default"}
              variant={isLive ? "primary" : "soft"}
              className="font-semibold tabular-nums"
            >
              {staticStatusText ?? (
                <LocalDateTime
                  iso={startTimeUTC}
                  options={TIME_OPTIONS}
                  fallback="Upcoming"
                />
              )}
            </Chip>
            {(startTimeUTC || fallbackDate) && (
              <span className="mt-1 text-[11px] font-medium tabular-nums text-muted">
                {startTimeUTC ? (
                  <LocalDateTime
                    iso={startTimeUTC}
                    options={DATE_OPTIONS}
                    fallback={fallbackDate}
                  />
                ) : (
                  fallbackDate
                )}
              </span>
            )}
          </div>

          <div className="flex min-w-0 flex-col items-center gap-1 text-center">
            <Avatar size="md" className="shrink-0 bg-surface">
              <Avatar.Image src={homeLogo} alt={homeTeam?.abbrev} />
              <Avatar.Fallback className="text-xs font-bold">
                {homeTeam?.abbrev}
              </Avatar.Fallback>
            </Avatar>
            <span className="truncate text-xs font-bold tracking-tight text-foreground">
              {homeTeam?.abbrev ?? homeName}
            </span>
            {!isUpcoming && homeTeam?.sog != null && (
              <span className="text-[10px] font-medium tabular-nums text-muted">
                SOG {homeTeam.sog}
              </span>
            )}
          </div>
        </div>

        {/* Tablet & Desktop Layout (sm+): full city/name + side scores */}
        <div className="relative z-10 hidden sm:grid sm:grid-cols-[1fr_auto_1fr] items-center gap-4 px-6 py-3.5">
          {/* Away Team */}
          <div className="flex min-w-0 items-center justify-start gap-3">
            <Avatar size="lg" className="shrink-0 bg-surface">
              <Avatar.Image src={awayLogo} alt={awayTeam?.abbrev} />
              <Avatar.Fallback className="text-xs font-bold">
                {awayTeam?.abbrev}
              </Avatar.Fallback>
            </Avatar>

            <div className="min-w-0">
              {awayCity && (
                <div className="truncate text-xs leading-tight text-muted">
                  {awayCity}
                </div>
              )}
              <div className="truncate text-base font-bold tracking-tight leading-tight text-foreground">
                {awayName}
              </div>
              {!isUpcoming && awayTeam?.sog != null && (
                <div className="text-xs font-medium tabular-nums text-muted">
                  SOG: {awayTeam.sog}
                </div>
              )}
            </div>

            {!isUpcoming && (
              <span className="ml-auto text-3xl font-extrabold tabular-nums tracking-tight text-foreground">
                {awayTeam?.score ?? 0}
              </span>
            )}
          </div>

          {/* Center Status & Date */}
          <div className="flex shrink-0 flex-col items-center justify-center px-2 text-center">
            <Chip
              size="sm"
              color={isLive ? "danger" : "default"}
              variant={isLive ? "primary" : "soft"}
              className="font-semibold tabular-nums"
            >
              {staticStatusText ?? (
                <LocalDateTime
                  iso={startTimeUTC}
                  options={TIME_OPTIONS}
                  fallback="Upcoming"
                />
              )}
            </Chip>
            {(startTimeUTC || fallbackDate) && (
              <span className="mt-1 text-xs font-medium tabular-nums text-muted">
                {startTimeUTC ? (
                  <LocalDateTime
                    iso={startTimeUTC}
                    options={DATE_OPTIONS}
                    fallback={fallbackDate}
                  />
                ) : (
                  fallbackDate
                )}
              </span>
            )}
          </div>

          {/* Home Team */}
          <div className="flex min-w-0 items-center justify-end gap-3">
            {!isUpcoming && (
              <span className="mr-auto text-3xl font-extrabold tabular-nums tracking-tight text-foreground">
                {homeTeam?.score ?? 0}
              </span>
            )}

            <div className="min-w-0 text-right">
              {homeCity && (
                <div className="truncate text-xs leading-tight text-muted">
                  {homeCity}
                </div>
              )}
              <div className="truncate text-base font-bold tracking-tight leading-tight text-foreground">
                {homeName}
              </div>
              {!isUpcoming && homeTeam?.sog != null && (
                <div className="text-xs font-medium tabular-nums text-muted">
                  SOG: {homeTeam.sog}
                </div>
              )}
            </div>

            <Avatar size="lg" className="shrink-0 bg-surface">
              <Avatar.Image src={homeLogo} alt={homeTeam?.abbrev} />
              <Avatar.Fallback className="text-xs font-bold">
                {homeTeam?.abbrev}
              </Avatar.Fallback>
            </Avatar>
          </div>
        </div>
      </Surface>
    </div>
  );
}
