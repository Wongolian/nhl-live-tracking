"use client";
import { jersey } from "@/lib/jersey";

import Link from "next/link";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { LocalDateTime } from "@/components/ui/local-date-time";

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
import { getTeamPrimaryColor, getTeamLogoUrl } from "@/lib/teams";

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
  const left = getTeamPrimaryColor(awayTeam?.abbrev),
    right = getTeamPrimaryColor(homeTeam?.abbrev);
  const live = isGameLive(source);
  const networks = showBroadcasts
    ? getBroadcastNetworks(source?.tvBroadcasts)
    : [];
  function side(
    team: NhlTeamSummary | null | undefined,
    position: "away" | "home",
  ) {
    const tag =
      live && getTeamSituationTag(situation ?? source?.situation, position);
    return (
      <Link
        href={team?.abbrev ? "/teams/" + team.abbrev : "/teams"}
        className="banner-side"
        style={jersey(team?.abbrev)}
      >
        {team?.abbrev && (
          <Image
            unoptimized
            src={getTeamLogoUrl(team.abbrev, "dark")}
            alt={team.abbrev}
            width={94}
            height={94}
          />
        )}
        <span>{team?.placeName?.default}</span>
        <strong>
          {team?.commonName?.default ??
            team?.name?.default ??
            team?.abbrev ??
            position}
        </strong>
        <span>
          {isUpcoming
            ? team?.record
            : team?.sog != null
              ? team.sog + " SOG"
              : null}
          {tag && <Badge variant="warning">{tag}</Badge>}
        </span>
      </Link>
    );
  }

  return (
    <section
      className={cn("broadcast", compact && "mini", className)}
      style={{
        backgroundImage:
          "linear-gradient(100deg," +
          left +
          ",#16141f 45%,#16141f 55%," +
          right +
          ")",
      }}
    >
      <div className="broadcast-grid">
        {side(awayTeam, "away")}
        <div className="broadcast-score">
          <LocalDateTime
            iso={source?.startTimeUTC}
            options={DATE_OPTIONS}
            fallback={source?.gameDate}
          />
          {isUpcoming ? (
            <strong>
              <LocalDateTime
                iso={source?.startTimeUTC}
                options={TIME_OPTIONS}
                fallback="TBD"
              />
            </strong>
          ) : (
            <>
              <strong>
                {awayTeam?.score ?? 0} &ndash; {homeTeam?.score ?? 0}
              </strong>
              <b>
                {live && "LIVE "}
                {getGameStatusLabel(source) ?? source?.gameState}
              </b>
              <div className="flex flex-wrap justify-center gap-2">
                {linescorePeriods.map((p, i) => (
                  <span key={i}>
                    {formatPeriodLabel(p.periodDescriptor, i + 1)} {p.away ?? 0}
                    -{p.home ?? 0}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
        {side(homeTeam, "home")}
      </div>
      {(source?.venue?.default || networks.length > 0) && (
        <div className="broadcast-note">
          {[source?.venue?.default, networks.join(", ")]
            .filter(Boolean)
            .join("  /  ")}
        </div>
      )}
    </section>
  );
}
