"use client";

import Link from "next/link";
import { Tv } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { getBroadcastNetworks, getTeamSituationTag } from "@/lib/game-helpers";
import {
  formatPeriodLabel,
  getGameStatusLabel,
  isGameLive,
} from "@/lib/gameStatus";
import type {
  NhlBoxscoreResponse,
  NhlLandingResponse,
  NhlLinescorePeriod,
  NhlScoreboardGame,
  NhlSituation,
  NhlTeamSummary,
} from "@/lib/nhl";
import { getDistinctTeamBarColors } from "@/lib/teams";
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
  linescorePeriods?: NhlLinescorePeriod[];
  situation?: NhlSituation | null;
  className?: string;
}

export function GameHeroBanner({
  source,
  awayTeam,
  homeTeam,
  isUpcoming,
  showBroadcasts = false,
  compact = false,
  linescorePeriods = [],
  situation,
  className,
}: GameHeroBannerProps) {
  const isDark = useIsDarkTheme();
  const [awayColor, homeColor] = getDistinctTeamBarColors(
    awayTeam?.abbrev,
    homeTeam?.abbrev,
    isDark
  );

  const isLive = isGameLive(source);
  const inIntermission = Boolean(source?.clock?.inIntermission);
  const timeRemaining = source?.clock?.timeRemaining ?? null;
  const periodNum =
    source?.period ?? source?.periodDescriptor?.number ?? undefined;
  const periodBadge =
    periodNum != null || source?.periodDescriptor?.periodType
      ? formatPeriodLabel(
          source?.periodDescriptor,
          periodNum,
          "short"
        ).toUpperCase()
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
  const effectiveSituation = situation ?? source?.situation ?? null;
  const awayTag = isLive ? getTeamSituationTag(effectiveSituation, "away") : null;
  const homeTag = isLive ? getTeamSituationTag(effectiveSituation, "home") : null;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-card shadow-2xs",
        className
      )}
    >
      {/* Broadcast Arena Split Hero */}
      <div
        className={cn(
          "relative overflow-hidden px-4 sm:px-6",
          !isDark && "bg-muted/30",
          compact ? "py-4" : "py-5 sm:py-6"
        )}
        style={
          isDark
            ? {
                background: `linear-gradient(105deg, ${awayColor}2e 0%, ${awayColor}0e 42%, ${homeColor}0e 58%, ${homeColor}2e 100%)`,
              }
            : undefined
        }
      >
        {!isDark && (
          <>
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1.5"
              style={{ backgroundColor: awayColor }}
            />
            <span
              aria-hidden="true"
              className="absolute inset-y-0 right-0 w-1.5"
              style={{ backgroundColor: homeColor }}
            />
          </>
        )}
        {/* Mobile Layout (< sm) */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:hidden">
          <Link
            href={awayTeam?.abbrev ? `/teams/${awayTeam.abbrev}` : "/teams"}
            className="flex min-w-0 flex-col items-center gap-1.5 text-center"
          >
            <TeamLogoBadge
              abbrev={awayTeam?.abbrev}
              logoUrl={awayTeam?.logo}
              size="lg"
              alt={awayTeam?.abbrev ?? "Away"}
            />
            <span className="inline-flex items-center gap-1 truncate text-xs font-extrabold tracking-tight text-foreground">
              {awayTeam?.abbrev ?? awayName}
              {awayTag && (
                <Badge
                  variant="warning"
                  className="px-1 py-0 text-[0.5625rem] font-extrabold uppercase"
                >
                  {awayTag}
                </Badge>
              )}
            </span>
            {isUpcoming
              ? awayTeam?.record && (
                  <span className="text-[0.625rem] font-medium tabular-nums text-muted-foreground">
                    {awayTeam.record}
                  </span>
                )
              : awayTeam?.sog != null && (
                  <span className="text-[0.625rem] font-medium tabular-nums text-muted-foreground">
                    SOG {awayTeam.sog}
                  </span>
                )}
          </Link>

          <div className="flex flex-col items-center justify-center gap-1 text-center">
            {!isUpcoming && (
              <div className="flex items-center gap-3 text-3xl font-black tabular-nums tracking-tight">
                <span
                  className={cn(
                    awayLeading
                      ? "text-foreground"
                      : isDark
                        ? "text-muted-foreground/75"
                        : "text-muted-foreground"
                  )}
                >
                  {awayScore}
                </span>
                <span className="text-base font-bold text-muted-foreground/50">
                  –
                </span>
                <span
                  className={cn(
                    homeLeading
                      ? "text-foreground"
                      : isDark
                        ? "text-muted-foreground/75"
                        : "text-muted-foreground"
                  )}
                >
                  {homeScore}
                </span>
              </div>
            )}
            {isLive && timeRemaining ? (
              <Badge
                variant={inIntermission ? "secondary" : "success-solid"}
                className="px-2 py-0.5 text-[0.625rem] font-bold uppercase tracking-wide"
              >
                {inIntermission
                  ? `${periodBadge} INT`
                  : `${timeRemaining} ${periodBadge}`}
              </Badge>
            ) : (
              <Badge
                variant={isLive ? "success-solid" : "secondary"}
                className="px-2 py-0.5 text-[0.625rem] font-bold tabular-nums"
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
            className="flex min-w-0 flex-col items-center gap-1.5 text-center"
          >
            <TeamLogoBadge
              abbrev={homeTeam?.abbrev}
              logoUrl={homeTeam?.logo}
              size="lg"
              alt={homeTeam?.abbrev ?? "Home"}
            />
            <span className="inline-flex items-center gap-1 truncate text-xs font-extrabold tracking-tight text-foreground">
              {homeTeam?.abbrev ?? homeName}
              {homeTag && (
                <Badge
                  variant="warning"
                  className="px-1 py-0 text-[0.5625rem] font-extrabold uppercase"
                >
                  {homeTag}
                </Badge>
              )}
            </span>
            {isUpcoming
              ? homeTeam?.record && (
                  <span className="text-[0.625rem] font-medium tabular-nums text-muted-foreground">
                    {homeTeam.record}
                  </span>
                )
              : homeTeam?.sog != null && (
                  <span className="text-[0.625rem] font-medium tabular-nums text-muted-foreground">
                    SOG {homeTeam.sog}
                  </span>
                )}
          </Link>
        </div>

        {/* Desktop & Tablet Layout (>= sm) */}
        <div className="mx-auto hidden max-w-4xl grid-cols-[1fr_auto_1fr] items-center gap-6 sm:grid">
          {/* Away Side */}
          <Link
            href={awayTeam?.abbrev ? `/teams/${awayTeam.abbrev}` : "/teams"}
            className="group flex min-w-0 items-center justify-end gap-4 text-right"
          >
            <div className="min-w-0">
              {awayCity && (
                <div className="truncate text-xs font-medium text-muted-foreground">
                  {awayCity}
                </div>
              )}
              <div className="flex items-center justify-end gap-1.5">
                {awayTag && (
                  <Badge
                    variant="warning"
                    className="px-1.5 py-0 text-[0.625rem] font-extrabold uppercase"
                  >
                    {awayTag}
                  </Badge>
                )}
                <span className="truncate text-xl font-extrabold tracking-tight text-foreground group-hover:text-primary lg:text-2xl">
                  {awayName}
                </span>
              </div>
              {isUpcoming
                ? awayTeam?.record && (
                    <div className="mt-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                      {awayTeam.record}
                    </div>
                  )
                : awayTeam?.sog != null && (
                    <div className="mt-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
                      SOG {awayTeam.sog}
                    </div>
                  )}
            </div>
            <TeamLogoBadge
              abbrev={awayTeam?.abbrev}
              logoUrl={awayTeam?.logo}
              size="xl"
              alt={awayTeam?.abbrev ?? "Away"}
              className="group-hover:scale-105"
            />
          </Link>

          {/* Center Scoreboard Bug + Inline Period Linescore */}
          <div className="flex shrink-0 flex-col items-center justify-center gap-1.5 text-center">
            <div className="flex items-center gap-4 lg:gap-6">
              {!isUpcoming && (
                <span
                  className={cn(
                    "text-4xl font-black tabular-nums tracking-tight lg:text-5xl",
                    awayLeading
                      ? "text-foreground"
                      : isDark
                        ? "text-muted-foreground/75"
                        : "text-muted-foreground"
                  )}
                >
                  {awayScore}
                </span>
              )}

              {isLive && timeRemaining ? (
                <div className="flex flex-col items-center justify-center text-center">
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
                    className="mt-1 px-2.5 py-0.5 text-[0.6875rem] font-bold uppercase tracking-wide"
                  >
                    {inIntermission ? `${periodBadge} INT` : periodBadge}
                  </Badge>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center">
                  <Badge
                    variant={isLive ? "success-solid" : "secondary"}
                    className="px-2.5 py-0.5 text-xs font-bold tabular-nums"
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
                    <span className="mt-1 text-[0.6875rem] font-medium tabular-nums text-muted-foreground">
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
              )}

              {!isUpcoming && (
                <span
                  className={cn(
                    "text-4xl font-black tabular-nums tracking-tight lg:text-5xl",
                    homeLeading
                      ? "text-foreground"
                      : isDark
                        ? "text-muted-foreground/75"
                        : "text-muted-foreground"
                  )}
                >
                  {homeScore}
                </span>
              )}
            </div>

            {!isUpcoming && linescorePeriods.length > 0 && (
              <div className="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-border/60 bg-card/85 px-2.5 py-0.5 text-[0.625rem] font-medium tabular-nums text-muted-foreground">
                {linescorePeriods.map((p, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1">
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-border">
                        ·
                      </span>
                    )}
                    <span className="font-semibold text-foreground/80">
                      {formatPeriodLabel(p.periodDescriptor, idx + 1, "short")}
                    </span>
                    <span>
                      {p.away ?? 0}–{p.home ?? 0}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Home Side */}
          <Link
            href={homeTeam?.abbrev ? `/teams/${homeTeam.abbrev}` : "/teams"}
            className="group flex min-w-0 items-center justify-start gap-4 text-left"
          >
            <TeamLogoBadge
              abbrev={homeTeam?.abbrev}
              logoUrl={homeTeam?.logo}
              size="xl"
              alt={homeTeam?.abbrev ?? "Home"}
              className="group-hover:scale-105"
            />
            <div className="min-w-0">
              {homeCity && (
                <div className="truncate text-xs font-medium text-muted-foreground">
                  {homeCity}
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xl font-extrabold tracking-tight text-foreground group-hover:text-primary lg:text-2xl">
                  {homeName}
                </span>
                {homeTag && (
                  <Badge
                    variant="warning"
                    className="px-1.5 py-0 text-[0.625rem] font-extrabold uppercase"
                  >
                    {homeTag}
                  </Badge>
                )}
              </div>
              {isUpcoming
                ? homeTeam?.record && (
                    <div className="mt-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                      {homeTeam.record}
                    </div>
                  )
                : homeTeam?.sog != null && (
                    <div className="mt-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
                      SOG {homeTeam.sog}
                    </div>
                  )}
            </div>
          </Link>
        </div>
      </div>

      {/* Venue + Broadcast Networks Strip */}
      {(venueName || networks.length > 0) && (
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-border/60 bg-muted/25 px-4 py-2 text-xs text-muted-foreground">
          {networks.length > 0 && (
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <Tv className="size-3.5 text-primary" />
              <span>{networks.join(", ")}</span>
            </span>
          )}
          {networks.length > 0 && venueName && (
            <span aria-hidden="true" className="text-border">
              •
            </span>
          )}
          {venueName && <span>{venueName}</span>}
        </div>
      )}
    </div>
  );
}
