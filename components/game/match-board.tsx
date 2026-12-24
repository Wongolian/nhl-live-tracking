"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MapPin, Tv } from "lucide-react";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { getBroadcastNetworks, getTeamSituationTag } from "@/lib/game-helpers";
import {
  formatPeriodLabel,
  getGameStatusLabel,
  isGameLive,
  isGameUpcoming,
} from "@/lib/gameStatus";
import { jersey } from "@/lib/jersey";
import type {
  NhlBoxscoreResponse,
  NhlLandingResponse,
  NhlLinescorePeriod,
  NhlScoreboardGame,
  NhlTeamSummary,
} from "@/lib/nhl";
import { getTeamByAbbrev, getTeamLogoUrl } from "@/lib/teams";

interface BoardProps {
  source: NhlLandingResponse | NhlScoreboardGame | NhlBoxscoreResponse;
  away?: NhlTeamSummary | null;
  home?: NhlTeamSummary | null;
  goals?: NhlLinescorePeriod[];
  shots?: NhlLinescorePeriod[];
  ticket?: boolean;
}

function Club({
  team,
  side,
  source,
}: Pick<BoardProps, "source"> & {
  team?: NhlTeamSummary | null;
  side: "away" | "home";
}) {
  const code = team?.abbrev;
  const club = getTeamByAbbrev(code);
  const future = isGameUpcoming(source);
  const situation =
    isGameLive(source) && getTeamSituationTag(source.situation, side);
  const logoSrc = code ? getTeamLogoUrl(code, "dark") : team?.logo;

  return (
    <Link
      className={`mc-club ${side}`}
      style={jersey(code)}
      href={code ? `/teams/${code}` : "/teams"}
      prefetch={false}
    >
      {logoSrc && (
        <Image
          unoptimized
          loading="eager"
          src={logoSrc}
          alt=""
          width={130}
          height={130}
        />
      )}
      <div>
        <small>{club?.placeName ?? team?.placeName?.default ?? side}</small>
        <strong>{club?.commonName ?? team?.commonName?.default ?? code}</strong>
        <span>
          {future
            ? team?.record
            : team?.sog != null
              ? `${team.sog} shots`
              : null}
          {situation && <em>{situation}</em>}
        </span>
      </div>
      {!future && <b>{team?.score ?? "–"}</b>}
    </Link>
  );
}

export function MatchBoard({
  source,
  away,
  home,
  goals = [],
  shots = [],
  ticket = false,
}: BoardProps) {
  const [showShots, setShots] = useState(false);
  const future = isGameUpcoming(source);
  const usingShots = shots.length > 0 && (showShots || !goals.length);
  const periods = usingShots ? shots : goals;
  const networks = getBroadcastNetworks(source.tvBroadcasts).join(" · ");
  const venue = source.venue?.default;

  return (
    <section
      aria-label="Matchup"
      className={ticket ? "mc-board mc-ticket" : "mc-board mc-wide"}
    >
      <div className="mc-meta">
        <LocalDateTime
          iso={source.startTimeUTC}
          options={{
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
          }}
          fallback={source.gameDate}
        />
        {venue && (
          <span>
            <MapPin size={14} aria-hidden="true" />
            {venue}
          </span>
        )}
        {networks && (
          <span className="mc-networks">
            <Tv size={14} aria-hidden="true" />
            {networks}
          </span>
        )}
      </div>

      <div className="mc-jerseys">
        <Club source={source} team={away} side="away" />
        <div className="mc-clock" data-live={isGameLive(source)} role="status">
          {future ? (
            <>
              <small>Puck drop</small>
              <LocalDateTime
                iso={source.startTimeUTC}
                options={{
                  hour: "numeric",
                  minute: "2-digit",
                  timeZoneName: "short",
                }}
                fallback="TBD"
              />
            </>
          ) : (
            <>
              {isGameLive(source) && <small>Live</small>}
              <strong>{getGameStatusLabel(source) ?? source.gameState}</strong>
            </>
          )}
        </div>
        <Club source={source} team={home} side="home" />
      </div>

      {!future && periods.length > 0 && (
        <div className="mc-matrix">
          <div role="group" aria-label="Period breakdown">
            <button
              type="button"
              aria-pressed={!usingShots}
              disabled={!goals.length}
              onClick={() => setShots(false)}
            >
              Goals
            </button>
            <button
              type="button"
              aria-pressed={usingShots}
              disabled={!shots.length}
              onClick={() => setShots(true)}
            >
              Shots
            </button>
          </div>
          <div className="mc-scroll">
            <table aria-label={`${usingShots ? "Shots" : "Goals"} by period`}>
              <thead>
                <tr>
                  <th scope="col">Club</th>
                  {periods.map((p, i) => (
                    <th key={i} scope="col">
                      {formatPeriodLabel(p.periodDescriptor, i + 1)}
                    </th>
                  ))}
                  <th scope="col">Total</th>
                </tr>
              </thead>
              <tbody>
                {(["away", "home"] as const).map((side) => {
                  const t = side === "away" ? away : home;
                  return (
                    <tr key={side}>
                      <th scope="row" style={jersey(t?.abbrev)}>
                        {t?.abbrev}
                      </th>
                      {periods.map((p, i) => (
                        <td key={i}>{p[side] ?? "–"}</td>
                      ))}
                      <td>{(usingShots ? t?.sog : t?.score) ?? "–"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {ticket && (
        <Link className="mc-open" href={`/game/${source.id}`} prefetch={false}>
          Open Game Center <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}
