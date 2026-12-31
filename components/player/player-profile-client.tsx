"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { Scale, Star } from "lucide-react";
import { PlayerHistory, RecentForm } from "./player-highlights";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { jersey } from "@/lib/jersey";
import {
  calculateAge,
  formatGaa,
  formatHeightInches,
  formatPlusMinus,
  formatSavePct,
  formatSeasonLabel,
} from "@/lib/formatters";
import type {
  NhlPlayerGameLogEntry,
  NhlPlayerLandingResponse,
} from "@/lib/nhl";
import {
  NHL_REGULAR_SEASON_GAMES,
  projectSeasonPace,
  shouldShowPlayerPace,
} from "@/lib/schedule-strength";
import { getTeamLogoUrl } from "@/lib/teams";
import { useUnitSystem } from "@/lib/units";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { toggleWatchedPlayer, useWatchlist } from "@/lib/watchlist";

const PlayerAdvancedStats = dynamic(
  () =>
    import("./player-advanced-stats").then((m) => m.PlayerAdvancedStats),
  {
    ssr: false,
    loading: () => <Skeleton className="h-72 w-full rounded-xl" />,
  }
);

const PlayerEdgePanel = dynamic(
  () => import("./player-edge-panel").then((m) => m.PlayerEdgePanel),
  {
    ssr: false,
    loading: () => <Skeleton className="h-72 w-full rounded-xl" />,
  }
);

const PlayerGameLog = dynamic(
  () => import("./player-game-log").then((m) => m.PlayerGameLog),
  {
    ssr: false,
    loading: () => <Skeleton className="h-72 w-full rounded-xl" />,
  }
);

export function PlayerProfileClient({
  player,
  gameLog,
}: {
  player: NhlPlayerLandingResponse;
  gameLog: NhlPlayerGameLogEntry[];
}) {
  const isDark = useIsDarkTheme();
  const unit = useUnitSystem();
  const watchlist = useWatchlist();
  const isWatched = watchlist.some((p) => p.id === String(player.playerId));
  const isMetric = unit === "metric";
  const isGoalie = player.position === "G";
  const fullName = `${player.firstName?.default ?? ""} ${
    player.lastName?.default ?? ""
  }`.trim();
  const teamAbbrev = player.currentTeamAbbrev;
  const teamLogo = teamAbbrev ? getTeamLogoUrl(teamAbbrev, "dark") : null;

  const currentStats = player.featuredStats?.regularSeason?.subSeason;
  const careerStats =
    player.careerTotals?.regularSeason ??
    player.featuredStats?.regularSeason?.career;
  const effectiveLog =
    gameLog.length > 0 ? gameLog : (player.last5Games ?? []);

  const age = calculateAge(player.birthDate);
  const birthplace = [
    player.birthCity?.default,
    player.birthStateProvince?.default,
    player.birthCountry,
  ]
    .filter(Boolean)
    .join(", ");

  const draft = player.draftDetails;
  const draftLabel = draft?.year
    ? `${draft.year} • Rd ${draft.round} (#${draft.overallPick} overall, ${draft.teamAbbrev})`
    : "Undrafted";

  const draftedFrom = [
    draft?.draftedFromTeam?.default,
    draft?.draftedFromLeagueAbbrev?.default,
  ]
    .filter(Boolean)
    .join(" · ");
  const hasHistory = Boolean(player.biography || player.awards?.length);

  const gp = currentStats?.gamesPlayed ?? 0;
  const showPace = shouldShowPlayerPace(
    player.isActive,
    player.featuredStats?.season,
    gp
  );

  const paceGoals = showPace
    ? projectSeasonPace(currentStats?.goals, gp)
    : null;
  const paceAssists = showPace
    ? projectSeasonPace(currentStats?.assists, gp)
    : null;
  const pacePoints = showPace
    ? projectSeasonPace(currentStats?.points, gp)
    : null;
  const pacePlusMinus = showPace
    ? projectSeasonPace(currentStats?.plusMinus, gp)
    : null;
  const paceWins = showPace ? projectSeasonPace(currentStats?.wins, gp) : null;
  const paceShutouts = showPace
    ? projectSeasonPace(currentStats?.shutouts, gp)
    : null;

  const headlineCards: {
    label: string;
    value: string;
    rank?: string;
    pace?: string | null;
  }[] = isGoalie
    ? [
        { label: "GP", value: String(gp) },
        {
          label: "W-L-OT",
          rank: player.ranks?.wins ? `${player.ranks.wins} (wins)` : undefined,
          value: `${currentStats?.wins ?? 0}-${currentStats?.losses ?? 0}-${currentStats?.otLosses ?? 0}`,
          pace: paceWins != null ? `${paceWins} W pace` : null,
        },
        {
          label: "GAA",
          rank: player.ranks?.goalsAgainstAvg,
          value: formatGaa(currentStats?.goalsAgainstAvg),
        },
        {
          label: "SV%",
          rank: player.ranks?.savePctg,
          value: formatSavePct(currentStats?.savePctg),
        },
        {
          label: "Shutouts",
          rank: player.ranks?.shutouts,
          value: String(currentStats?.shutouts ?? 0),
          pace: paceShutouts != null ? `${paceShutouts} pace` : null,
        },
        {
          label: "Career W",
          rank: player.careerRanks?.wins,
          value: String(careerStats?.wins ?? "—"),
        },
      ]
    : [
        { label: "GP", value: String(gp) },
        {
          label: "Goals",
          rank: player.ranks?.goals,
          value: String(currentStats?.goals ?? 0),
          pace: paceGoals != null ? `${paceGoals} pace` : null,
        },
        {
          label: "Assists",
          rank: player.ranks?.assists,
          value: String(currentStats?.assists ?? 0),
          pace: paceAssists != null ? `${paceAssists} pace` : null,
        },
        {
          label: "Points",
          rank: player.ranks?.points,
          value: String(currentStats?.points ?? 0),
          pace: pacePoints != null ? `${pacePoints} pace` : null,
        },
        {
          label: "+/-",
          value: formatPlusMinus(currentStats?.plusMinus),
          pace:
            pacePlusMinus != null
              ? `${formatPlusMinus(pacePlusMinus)} pace`
              : null,
        },
        {
          label: "Career PTS",
          rank: player.careerRanks?.points,
          value: String(careerStats?.points ?? "—"),
        },
      ];

  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/teams" transitionTypes={["nav-back"]}>
                Teams
              </BreadcrumbLink>
            </BreadcrumbItem>
            {teamAbbrev && (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbLink
                    href={`/teams/${teamAbbrev}`}
                    transitionTypes={["nav-back"]}
                  >
                    {teamAbbrev}
                  </BreadcrumbLink>
                </BreadcrumbItem>
              </>
            )}
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{fullName}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex items-center gap-2">
          {Boolean(player.inHHOF) && (
            <Badge variant="warning">Hall of Fame</Badge>
          )}
          <Button
            type="button"
            variant={isWatched ? "secondary" : "outline"}
            size="sm"
            className="gap-1.5"
            onClick={() =>
              toggleWatchedPlayer({
                id: String(player.playerId),
                name: fullName,
                teamAbbrev: teamAbbrev ?? "NHL",
                position: player.position ?? "F",
                headshot: player.headshot,
              })
            }
          >
            <Star
              className={
                isWatched
                  ? "size-3.5 fill-amber-400 text-amber-500"
                  : "size-3.5"
              }
            />
            {isWatched ? "Watching" : "Watch"}
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href={`/compare?a=${player.playerId}`}>
              <Scale className="size-3.5" />
              Compare
            </Link>
          </Button>
        </div>
      </div>

      {/* Hero Profile Banner */}
      <section className="ot-profile ot-portrait" style={jersey(teamAbbrev)}>
        <Avatar>
          <AvatarImage
            src={player.headshot}
            alt={fullName}
            className="object-cover"
          />
          <AvatarFallback className="text-xl font-bold">
            {teamAbbrev ?? "NHL"}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0">
          <small>
            {player.isCaptain && "Captain · "}
            {player.position}
            {player.sweaterNumber != null && ` / #${player.sweaterNumber}`}
            {teamAbbrev && (
              <Link href={`/teams/${teamAbbrev}`}>
                {" "}
                · {player.fullTeamName?.default ?? teamAbbrev} →
              </Link>
            )}
          </small>
          <h1>{fullName}</h1>
          <p>
            {isMetric && player.heightInCentimeters
              ? `${player.heightInCentimeters} cm`
              : formatHeightInches(player.heightInInches)}{" "}
            •{" "}
            {isMetric && player.weightInKilograms
              ? `${player.weightInKilograms} kg`
              : player.weightInPounds
                ? `${player.weightInPounds} lb`
                : "—"}{" "}
            • {isGoalie ? "Catches" : "Shoots"} {player.shootsCatches ?? "—"}
            {age != null ? ` • Age ${age}` : ""}
            {birthplace ? ` • ${birthplace}` : ""}
          </p>
          <p>
            Draft: {draftLabel}
            {draftedFrom ? ` · ${draftedFrom}` : ""}
          </p>
        </div>

        {teamLogo && (
          <Image
            unoptimized
            loading="eager"
            style={{ height: "auto" }}
            alt=""
            src={teamLogo}
            width={125}
            height={125}
          />
        )}
      </section>

      {currentStats && (
        <>
          <div className="ot-season-caption">
            <span>
              {formatSeasonLabel(player.featuredStats?.season)} regular season ·{" "}
              {gp} GP
            </span>
            {showPace && (
              <span>
                {NHL_REGULAR_SEASON_GAMES} GP pace ·{" "}
                {isGoalie
                  ? `${paceWins ?? 0} W / ${paceShutouts ?? 0} SO`
                  : `${paceGoals ?? 0} G / ${paceAssists ?? 0} A / ${pacePoints ?? 0} PTS`}
              </span>
            )}
          </div>
          <dl className="ot-numbers">
            {headlineCards.map((stat) => (
              <div key={stat.label}>
                <dt>{stat.label}</dt>
                <dd>{stat.value}</dd>
                {stat.rank && <span className="ot-rank">{stat.rank}</span>}
                {stat.pace && <small>{stat.pace}</small>}
              </div>
            ))}
          </dl>
        </>
      )}

      {/* Deep-Dive Profile Tabs */}
      <Tabs defaultValue="gamelog" className="ot-tabs-rail space-y-6 lg:space-y-0">
        <div className="ot-tabs-nav no-scrollbar overflow-x-auto pb-0.5 lg:overflow-visible lg:pb-0">
          <TabsList className="w-max sm:w-auto">
            <TabsTrigger value="gamelog">
              Game log ({effectiveLog.length})
            </TabsTrigger>
            <TabsTrigger value="standard">
              {isGoalie ? "Standard & Quality Starts" : "Standard & Extra"}
            </TabsTrigger>
            <TabsTrigger value="analytics">
              {isGoalie ? "Saves by Strength" : "Possession & Rates"}
            </TabsTrigger>
            <TabsTrigger value="edge">NHL EDGE</TabsTrigger>
            {hasHistory && (
              <TabsTrigger value="history">Bio &amp; Awards</TabsTrigger>
            )}
          </TabsList>
        </div>

        <div className="min-w-0">
          <TabsContent value="gamelog">
            <RecentForm player={player} />
            <PlayerGameLog games={effectiveLog} isGoalie={isGoalie} />
          </TabsContent>

          <TabsContent value="standard">
            <PlayerAdvancedStats
              playerId={player.playerId}
              isGoalie={isGoalie}
              section="standard"
            />
          </TabsContent>

          <TabsContent value="analytics">
            <PlayerAdvancedStats
              playerId={player.playerId}
              isGoalie={isGoalie}
              section="analytics"
            />
          </TabsContent>

          <TabsContent value="edge">
            <PlayerEdgePanel
              playerId={player.hasEdgeStats === false ? undefined : player.playerId}
              isGoalie={isGoalie}
            />
          </TabsContent>

          {hasHistory && (
            <TabsContent value="history">
              <PlayerHistory player={player} isDark={isDark} />
            </TabsContent>
          )}
        </div>
      </Tabs>
    </div>
  );
}
