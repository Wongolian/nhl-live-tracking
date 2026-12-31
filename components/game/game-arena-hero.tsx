"use client";

import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { getTeamSituationTag } from "@/lib/game-helpers";
import {
  formatPeriodLabel,
  getGameStatusLabel,
  isGameFinished,
  isGameLive,
  isGameUpcoming,
} from "@/lib/gameStatus";
import { jersey } from "@/lib/jersey";
import type {
  NhlBoxscoreResponse,
  NhlLandingResponse,
  NhlScoreboardGame,
  NhlTeamSummary,
} from "@/lib/nhl";
import {
  getTeamByAbbrev,
  getTeamLogoUrl,
} from "@/lib/teams";
import { cn } from "@/lib/utils";

interface GameArenaHeroProps {
  source: NhlLandingResponse | NhlScoreboardGame | NhlBoxscoreResponse;
  awayTeam?: NhlTeamSummary | null;
  homeTeam?: NhlTeamSummary | null;
  compact?: boolean;
}

function ArenaClubSide({
  team,
  side,
  isUpcoming,
  isLive,
  situationTag,
  compact = false,
}: {
  team?: NhlTeamSummary | null;
  side: "away" | "home";
  isUpcoming: boolean;
  isLive: boolean;
  situationTag: string | null;
  compact?: boolean;
}) {
  const abbrev = team?.abbrev;
  const club = getTeamByAbbrev(abbrev);
  const logoUrl = abbrev ? getTeamLogoUrl(abbrev, "dark") : team?.logo;
  const place = club?.placeName ?? team?.placeName?.default ?? side;
  const name = club?.commonName ?? team?.commonName?.default ?? abbrev ?? "TBD";
  const isHome = side === "home";

  return (
    <Link
      href={abbrev ? `/teams/${abbrev}` : "/teams"}
      prefetch={false}
      style={jersey(abbrev)}
      className={cn(
        "arena-side",
        side,
        compact && "px-4! py-4! sm:px-6!"
      )}
    >
      {abbrev && (
        <span aria-hidden="true" className="arena-watermark">
          {abbrev}
        </span>
      )}

      {logoUrl && (
        <Image
          unoptimized
          loading="eager"
          src={logoUrl}
          alt={name}
          width={compact ? 96 : 144}
          height={compact ? 96 : 144}
          className={cn(
            "shrink-0 object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,0.5)]",
            compact ? "size-20 sm:size-24" : "size-20 sm:size-28 lg:size-34"
          )}
        />
      )}

      <div className="min-w-0 flex-1 space-y-1.5">
        <div
          className={cn(
            "flex flex-wrap items-center gap-2",
            isHome && "md:justify-end"
          )}
        >
          <span className="text-xs font-bold uppercase tracking-widest text-white/80">
            {place}
          </span>
          {isLive && situationTag && (
            <Badge
              variant="warning"
              className="h-5 border border-amber-400/80 bg-[#0b0f17]/90 px-2 text-[0.6875rem] font-extrabold tracking-wide text-amber-300 shadow-sm [text-shadow:none]"
            >
              {situationTag}
            </Badge>
          )}
        </div>

        <div
          className={cn(
            "truncate font-black tracking-tight text-white drop-shadow-xs",
            compact ? "text-lg sm:text-2xl" : "text-2xl sm:text-3xl lg:text-4xl"
          )}
        >
          {name}
        </div>

        <div className="text-sm font-semibold tabular-nums text-white/85">
          {isUpcoming
            ? (team?.record ?? "Record TBD")
            : team?.sog != null
              ? `${team.sog} shots on goal`
              : (team?.record ?? "")}
        </div>
      </div>
    </Link>
  );
}

export function GameArenaHero({
  source,
  awayTeam,
  homeTeam,
  compact = false,
}: GameArenaHeroProps) {
  const isUpcoming = isGameUpcoming(source);
  const isLive = isGameLive(source);
  const isFinal = isGameFinished(source);

  const awaySituation = isLive
    ? getTeamSituationTag(source.situation, "away")
    : null;
  const homeSituation = isLive
    ? getTeamSituationTag(source.situation, "home")
    : null;

  const statusLabel = getGameStatusLabel(source) ?? source.gameState;
  const inIntermission = Boolean(source.clock?.inIntermission);
  const clockTime = source.clock?.timeRemaining ?? null;
  const periodShort =
    source.periodDescriptor || source.period != null
      ? formatPeriodLabel(
          source.periodDescriptor,
          source.period ?? undefined,
          "short"
        ).toUpperCase()
      : "LIVE";
  const livePeriodLabel = inIntermission ? "INT" : periodShort;
  const liveClockLabel = clockTime ?? (inIntermission ? periodShort : "LIVE");

  const awayScore = awayTeam?.score ?? 0;
  const homeScore = homeTeam?.score ?? 0;
  const awayDimmed = isFinal && homeScore > awayScore;
  const homeDimmed = isFinal && awayScore > homeScore;

  return (
    <section aria-label="Matchup" className="arena-hero">
      <div className={cn("arena-stage", compact && "min-h-0! rounded-xl")}>
        <ArenaClubSide
          team={awayTeam}
          side="away"
          isUpcoming={isUpcoming}
          isLive={isLive}
          situationTag={awaySituation}
          compact={compact}
        />

        {/* Full-Height Center Broadcast Column */}
        <div
          role="status"
          className={cn(
            "arena-medallion",
            compact && "gap-1.5! px-4! py-3!"
          )}
        >
          {isLive ? (
            <div className="flex items-center justify-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-live animate-pulse motion-reduce:animate-none"
              />
              <span className="text-sm font-black tracking-tight tabular-nums text-white sm:text-base">
                {liveClockLabel}
              </span>
              <span aria-hidden="true" className="text-xs font-bold text-white/40">
                ·
              </span>
              <span className="text-xs font-extrabold tracking-wider text-white/75">
                {livePeriodLabel}
              </span>
            </div>
          ) : (
            <span className="text-xs font-extrabold uppercase tracking-widest text-white/75">
              {isUpcoming ? "Puck drop" : statusLabel}
            </span>
          )}

          {isUpcoming ? (
            <div className="text-xl font-black tracking-tight tabular-nums text-white sm:text-2xl">
              <LocalDateTime
                iso={source.startTimeUTC}
                options={{
                  hour: "numeric",
                  minute: "2-digit",
                  timeZoneName: "short",
                }}
                fallback="TBD"
              />
            </div>
          ) : (
            <div className="flex items-center justify-center gap-3 sm:gap-4">
              <span
                className={cn(
                  "font-black leading-none tracking-tight tabular-nums",
                  compact
                    ? "text-3xl sm:text-4xl"
                    : "text-4xl sm:text-5xl",
                  awayDimmed ? "text-white/45" : "text-white"
                )}
              >
                {awayTeam?.score ?? "–"}
              </span>
              <span
                aria-hidden="true"
                className="text-2xl font-bold text-white/30"
              >
                –
              </span>
              <span
                className={cn(
                  "font-black leading-none tracking-tight tabular-nums",
                  compact
                    ? "text-3xl sm:text-4xl"
                    : "text-4xl sm:text-5xl",
                  homeDimmed ? "text-white/45" : "text-white"
                )}
              >
                {homeTeam?.score ?? "–"}
              </span>
            </div>
          )}
        </div>

        <ArenaClubSide
          team={homeTeam}
          side="home"
          isUpcoming={isUpcoming}
          isLive={isLive}
          situationTag={homeSituation}
          compact={compact}
        />
      </div>
    </section>
  );
}
