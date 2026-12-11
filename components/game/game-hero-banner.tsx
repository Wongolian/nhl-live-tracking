"use client";

import Image from "next/image";
import Link from "next/link";
import { Tv } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { getBroadcastNetworks } from "@/lib/game-helpers";
import {
  getGameStatusLabel,
  isGameLive,
  PERIOD_NAMES,
} from "@/lib/gameStatus";
import type {
  NhlBoxscoreResponse,
  NhlLandingResponse,
  NhlScoreboardGame,
  NhlTeamSummary,
} from "@/lib/nhl";
import { getTeamLogoUrl, getTeamPrimaryColor } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

const TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
};

const DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  year: "numeric",
};

interface GameHeroBannerProps {
  source: NhlBoxscoreResponse | NhlLandingResponse | NhlScoreboardGame | null;
  awayTeam?: NhlTeamSummary | null;
  homeTeam?: NhlTeamSummary | null;
  isUpcoming: boolean;
  showBroadcasts?: boolean;
  compact?: boolean;
  className?: string;
}

export function GameHeroBanner({
  source,
  awayTeam,
  homeTeam,
  isUpcoming,
  showBroadcasts = false,
  compact = false,
  className,
}: GameHeroBannerProps) {
  const isDark = useIsDarkTheme();
  const awayColor = getTeamPrimaryColor(awayTeam?.abbrev, "#1e3a8a");
  const homeColor = getTeamPrimaryColor(homeTeam?.abbrev, "#991b1b");

  const awayLogo =
    getTeamLogoUrl(awayTeam?.abbrev, isDark ? "dark" : "light") ||
    awayTeam?.logo;
  const homeLogo =
    getTeamLogoUrl(homeTeam?.abbrev, isDark ? "dark" : "light") ||
    homeTeam?.logo;

  const isLive = isGameLive(source);
  const inIntermission = Boolean(source?.clock?.inIntermission);
  const timeRemaining = source?.clock?.timeRemaining ?? null;
  const periodNum =
    source?.period ?? source?.periodDescriptor?.number ?? undefined;
  const periodType = source?.periodDescriptor?.periodType;
  const periodBadge =
    periodType === "SO"
      ? "SO"
      : periodType === "OT"
        ? "OT"
        : periodNum != null
          ? (PERIOD_NAMES[periodNum] ?? `P${periodNum}`).toUpperCase()
          : "LIVE";

  const staticStatusLabel =
    getGameStatusLabel(source) ??
    (isUpcoming ? null : (source?.gameState ?? "FINAL"));

  const startTimeUTC = source?.startTimeUTC;
  const fallbackDate = source?.gameDate ?? "";
  const venueName = source?.venue?.default ?? "";
  const networks = showBroadcasts
    ? getBroadcastNetworks(source?.tvBroadcasts)
    : [];

  const awayCity =
    awayTeam?.placeName?.default ??
    awayTeam?.placeNameWithPreposition?.default ??
    "";
  const awayName =
    awayTeam?.commonName?.default ??
    awayTeam?.name?.default ??
    awayTeam?.abbrev ??
    "Away";

  const homeCity =
    homeTeam?.placeName?.default ??
    homeTeam?.placeNameWithPreposition?.default ??
    "";
  const homeName =
    homeTeam?.commonName?.default ??
    homeTeam?.name?.default ??
    homeTeam?.abbrev ??
    "Home";

  const awayScore = awayTeam?.score ?? 0;
  const homeScore = homeTeam?.score ?? 0;
  const awayLeading = !isUpcoming && awayScore > homeScore;
  const homeLeading = !isUpcoming && homeScore > awayScore;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-card shadow-2xs",
        className
      )}
    >
      {/* Main NHL-style scoreboard strip with diagonal team-color wings */}
      <div className="relative overflow-hidden">
        {/* Left diagonal racing stripes (Away team) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 hidden w-24 md:block lg:w-36"
        >
          <div
            className="absolute inset-y-0 left-0 w-20 lg:w-28"
            style={{
              backgroundColor: awayColor,
              clipPath: "polygon(0 0, 100% 0, 48% 100%, 0 100%)",
            }}
          />
          <div
            className="absolute inset-y-0 left-[54%] w-2.5 opacity-85 lg:left-[56%] lg:w-3"
            style={{
              backgroundColor: awayColor,
              transform: "skewX(-28deg)",
            }}
          />
        </div>

        {/* Right diagonal racing stripes (Home team) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-24 md:block lg:w-36"
        >
          <div
            className="absolute inset-y-0 right-0 w-20 lg:w-28"
            style={{
              backgroundColor: homeColor,
              clipPath: "polygon(52% 0, 100% 0, 100% 100%, 0 100%)",
            }}
          />
          <div
            className="absolute inset-y-0 right-[54%] w-2.5 opacity-85 lg:right-[56%] lg:w-3"
            style={{
              backgroundColor: homeColor,
              transform: "skewX(-28deg)",
            }}
          />
        </div>

        {/* Mobile subtle top team accent bar */}
        <div
          aria-hidden="true"
          className="flex h-1 w-full md:hidden"
        >
          <div className="flex-1" style={{ backgroundColor: awayColor }} />
          <div className="flex-1" style={{ backgroundColor: homeColor }} />
        </div>

        {/* Mobile Layout (< sm) */}
        <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-3.5 sm:hidden">
          <Link
            href={awayTeam?.abbrev ? `/teams/${awayTeam.abbrev}` : "/teams"}
            className="flex min-w-0 flex-col items-center gap-1 text-center"
          >
            <div className="flex size-11 items-center justify-center rounded-full bg-secondary/50 p-1.5">
              {awayLogo ? (
                <Image
                  src={awayLogo}
                  alt={awayTeam?.abbrev ?? "Away"}
                  width={32}
                  height={32}
                  unoptimized
                  className="size-8 object-contain"
                />
              ) : (
                <span className="text-xs font-bold">{awayTeam?.abbrev}</span>
              )}
            </div>
            <span className="truncate text-xs font-bold tracking-tight text-foreground">
              {awayTeam?.abbrev ?? awayName}
            </span>
            {isUpcoming
              ? awayTeam?.record && (
                  <span className="text-[10px] tabular-nums text-muted-foreground">
                    {awayTeam.record}
                  </span>
                )
              : awayTeam?.sog != null && (
                  <span className="text-[10px] tabular-nums text-muted-foreground">
                    SOG: {awayTeam.sog}
                  </span>
                )}
          </Link>

          <div className="flex shrink-0 flex-col items-center justify-center px-1 text-center">
            {!isUpcoming && (
              <div className="mb-1.5 flex items-center gap-2 text-2xl font-extrabold tabular-nums tracking-tight">
                <span
                  className={
                    awayLeading ? "text-foreground" : "text-muted-foreground"
                  }
                >
                  {awayScore}
                </span>
                <span className="text-sm font-medium text-muted-foreground">
                  –
                </span>
                <span
                  className={
                    homeLeading ? "text-foreground" : "text-muted-foreground"
                  }
                >
                  {homeScore}
                </span>
              </div>
            )}

            {isLive && timeRemaining ? (
              <div className="flex flex-col items-center gap-1">
                <span className="text-xs font-bold tabular-nums text-foreground">
                  {timeRemaining}
                </span>
                <Badge
                  variant={inIntermission ? "secondary" : "success-solid"}
                  className="px-2 py-0.5 text-[10px]"
                >
                  {inIntermission ? `${periodBadge} INT` : periodBadge}
                </Badge>
              </div>
            ) : (
              <Badge
                variant={isLive ? "success-solid" : "secondary"}
                className="tabular-nums"
              >
                {staticStatusLabel ?? (
                  <LocalDateTime
                    iso={startTimeUTC}
                    options={TIME_OPTIONS}
                    fallback="Upcoming"
                  />
                )}
              </Badge>
            )}
          </div>

          <Link
            href={homeTeam?.abbrev ? `/teams/${homeTeam.abbrev}` : "/teams"}
            className="flex min-w-0 flex-col items-center gap-1 text-center"
          >
            <div className="flex size-11 items-center justify-center rounded-full bg-secondary/50 p-1.5">
              {homeLogo ? (
                <Image
                  src={homeLogo}
                  alt={homeTeam?.abbrev ?? "Home"}
                  width={32}
                  height={32}
                  unoptimized
                  className="size-8 object-contain"
                />
              ) : (
                <span className="text-xs font-bold">{homeTeam?.abbrev}</span>
              )}
            </div>
            <span className="truncate text-xs font-bold tracking-tight text-foreground">
              {homeTeam?.abbrev ?? homeName}
            </span>
            {isUpcoming
              ? homeTeam?.record && (
                  <span className="text-[10px] tabular-nums text-muted-foreground">
                    {homeTeam.record}
                  </span>
                )
              : homeTeam?.sog != null && (
                  <span className="text-[10px] tabular-nums text-muted-foreground">
                    SOG: {homeTeam.sog}
                  </span>
                )}
          </Link>
        </div>

        {/* Tablet & Desktop Layout (sm+) — NHL.com centered broadcast bar */}
        <div
          className={cn(
            "relative z-10 hidden sm:grid sm:grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 md:px-24 lg:px-36",
            compact ? "py-3" : "py-4 lg:py-5"
          )}
        >
          {/* Away Side */}
          <div className="flex min-w-0 items-center gap-3.5">
            <Link
              href={awayTeam?.abbrev ? `/teams/${awayTeam.abbrev}` : "/teams"}
              className="group flex min-w-0 items-center gap-3"
            >
              {awayLogo && (
                <Image
                  src={awayLogo}
                  alt={awayTeam?.abbrev ?? "Away"}
                  width={52}
                  height={52}
                  unoptimized
                  className={cn(
                    "shrink-0 object-contain transition-transform group-hover:scale-105",
                    compact ? "size-11" : "size-12 lg:size-14"
                  )}
                />
              )}
              <div className="min-w-0">
                {awayCity && (
                  <div className="truncate text-xs leading-tight text-muted-foreground">
                    {awayCity}
                  </div>
                )}
                <div
                  className={cn(
                    "truncate font-extrabold leading-tight tracking-tight text-foreground group-hover:text-primary",
                    compact ? "text-base" : "text-lg lg:text-xl"
                  )}
                >
                  {awayName}
                </div>
                {isUpcoming
                  ? awayTeam?.record && (
                      <div className="mt-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                        {awayTeam.record}
                      </div>
                    )
                  : awayTeam?.sog != null && (
                      <div className="mt-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                        SOG: {awayTeam.sog}
                      </div>
                    )}
              </div>
            </Link>

            {!isUpcoming && (
              <span
                className={cn(
                  "ml-auto font-black tabular-nums tracking-tight",
                  compact ? "text-3xl" : "text-4xl lg:text-5xl",
                  awayLeading ? "text-foreground" : "text-muted-foreground/80"
                )}
              >
                {awayScore}
              </span>
            )}
          </div>

          {/* Center Clock / Status */}
          <div className="flex min-w-[116px] shrink-0 flex-col items-center justify-center px-2 text-center">
            {isLive && timeRemaining ? (
              <>
                <div className="flex items-center gap-1.5 text-sm font-bold tabular-nums text-foreground">
                  {!inIntermission && (
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full bg-success animate-pulse motion-reduce:animate-none"
                    />
                  )}
                  <span>{timeRemaining}</span>
                </div>
                <Badge
                  variant={inIntermission ? "secondary" : "success-solid"}
                  className="mt-1 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide"
                >
                  {inIntermission ? `${periodBadge} INT` : periodBadge}
                </Badge>
              </>
            ) : (
              <>
                <Badge
                  variant={isLive ? "success-solid" : "secondary"}
                  className="px-3 py-1 text-xs font-bold tabular-nums"
                >
                  {staticStatusLabel ?? (
                    <LocalDateTime
                      iso={startTimeUTC}
                      options={TIME_OPTIONS}
                      fallback="Upcoming"
                    />
                  )}
                </Badge>
                {(startTimeUTC || fallbackDate) && (
                  <span className="mt-1.5 text-[11px] font-medium tabular-nums text-muted-foreground">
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
              </>
            )}
          </div>

          {/* Home Side */}
          <div className="flex min-w-0 items-center justify-end gap-3.5">
            {!isUpcoming && (
              <span
                className={cn(
                  "mr-auto font-black tabular-nums tracking-tight",
                  compact ? "text-3xl" : "text-4xl lg:text-5xl",
                  homeLeading ? "text-foreground" : "text-muted-foreground/80"
                )}
              >
                {homeScore}
              </span>
            )}

            <Link
              href={homeTeam?.abbrev ? `/teams/${homeTeam.abbrev}` : "/teams"}
              className="group flex min-w-0 items-center justify-end gap-3 text-right"
            >
              <div className="min-w-0">
                {homeCity && (
                  <div className="truncate text-xs leading-tight text-muted-foreground">
                    {homeCity}
                  </div>
                )}
                <div
                  className={cn(
                    "truncate font-extrabold leading-tight tracking-tight text-foreground group-hover:text-primary",
                    compact ? "text-base" : "text-lg lg:text-xl"
                  )}
                >
                  {homeName}
                </div>
                {isUpcoming
                  ? homeTeam?.record && (
                      <div className="mt-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                        {homeTeam.record}
                      </div>
                    )
                  : homeTeam?.sog != null && (
                      <div className="mt-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                        SOG: {homeTeam.sog}
                      </div>
                    )}
              </div>

              {homeLogo && (
                <Image
                  src={homeLogo}
                  alt={homeTeam?.abbrev ?? "Home"}
                  width={52}
                  height={52}
                  unoptimized
                  className={cn(
                    "shrink-0 object-contain transition-transform group-hover:scale-105",
                    compact ? "size-11" : "size-12 lg:size-14"
                  )}
                />
              )}
            </Link>
          </div>
        </div>
      </div>

      {/* Broadcast & Venue Sub-bar (NHL.com style) */}
      {showBroadcasts && (networks.length > 0 || venueName) && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
          {networks.length > 0 && (
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <Tv className="size-3.5 text-muted-foreground" />
              {networks.join(", ")}
            </span>
          )}
          {networks.length > 0 && venueName && (
            <span aria-hidden="true">•</span>
          )}
          {venueName && <span>{venueName}</span>}
        </div>
      )}
    </div>
  );
}
