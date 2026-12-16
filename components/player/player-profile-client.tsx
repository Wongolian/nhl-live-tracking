"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { Award, Scale, Star } from "lucide-react";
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
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import {
  calculateAge,
  formatGaa,
  formatHeightInches,
  formatPlusMinus,
  formatSavePct,
  formatSeasonLabel,
} from "@/lib/formatters";
import type {
  EdgeGoalieDetail,
  EdgeSkaterDetail,
  NhlPlayerGameLogEntry,
  NhlPlayerLandingResponse,
  PlayerAdvancedStatsPayload,
} from "@/lib/nhl";
import {
  NHL_REGULAR_SEASON_GAMES,
  projectSeasonPace,
  shouldShowPlayerPace,
} from "@/lib/schedule-strength";
import {
  getContrastTextColor,
  getTeamBarColor,
  getTeamByAbbrev,
  getTeamLogoUrl,
} from "@/lib/teams";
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
  initialAdvancedStats,
  skaterEdge,
  goalieEdge,
}: {
  player: NhlPlayerLandingResponse;
  gameLog: NhlPlayerGameLogEntry[];
  initialAdvancedStats: PlayerAdvancedStatsPayload | null;
  skaterEdge: EdgeSkaterDetail | null;
  goalieEdge: EdgeGoalieDetail | null;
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
  const teamBarColor = getTeamBarColor(teamAbbrev, isDark, "#334155");
  const teamInfo = getTeamByAbbrev(teamAbbrev);
  const teamSecondary = teamInfo?.secondaryColor ?? teamBarColor;
  const teamLogo = teamAbbrev
    ? getTeamLogoUrl(teamAbbrev, isDark ? "dark" : "light")
    : null;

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

  const headlineCards: { label: string; value: string; pace?: string | null }[] =
    isGoalie
      ? [
          { label: "GP", value: String(gp) },
          {
            label: "W-L-OT",
            value: `${currentStats?.wins ?? 0}-${currentStats?.losses ?? 0}-${currentStats?.otLosses ?? 0}`,
            pace: paceWins != null ? `${paceWins} W pace` : null,
          },
          { label: "GAA", value: formatGaa(currentStats?.goalsAgainstAvg) },
          { label: "SV%", value: formatSavePct(currentStats?.savePctg) },
          {
            label: "Shutouts",
            value: String(currentStats?.shutouts ?? 0),
            pace: paceShutouts != null ? `${paceShutouts} pace` : null,
          },
          {
            label: "Career W",
            value: String(careerStats?.wins ?? "—"),
          },
        ]
      : [
          { label: "GP", value: String(gp) },
          {
            label: "Goals",
            value: String(currentStats?.goals ?? 0),
            pace: paceGoals != null ? `${paceGoals} pace` : null,
          },
          {
            label: "Assists",
            value: String(currentStats?.assists ?? 0),
            pace: paceAssists != null ? `${paceAssists} pace` : null,
          },
          {
            label: "Points",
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
            value: String(careerStats?.points ?? "—"),
          },
        ];

  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-3 sm:px-5 lg:px-6">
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

      {/* Hero Profile Card */}
      <Card
        style={
          isDark
            ? {
                backgroundImage: `linear-gradient(115deg, ${teamBarColor}30 0%, ${teamBarColor}0d 48%, transparent 78%)`,
              }
            : undefined
        }
        className="relative overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="h-1 w-full"
          style={{
            background: `linear-gradient(90deg, ${teamBarColor}, ${teamSecondary})`,
          }}
        />
        {teamLogo && (
          <Image
            src={teamLogo}
            alt=""
            width={220}
            height={220}
            unoptimized
            aria-hidden="true"
            className="pointer-events-none absolute -right-4 top-1/2 hidden size-48 -translate-y-1/2 object-contain opacity-[0.07] sm:block"
          />
        )}
        <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-center gap-4 sm:gap-5">
            <Avatar
              className="size-24 shrink-0 border-2 shadow-sm sm:size-32"
              style={{
                borderColor: `${teamBarColor}80`,
                backgroundColor: `${teamBarColor}1f`,
              }}
            >
              <AvatarImage
                src={player.headshot}
                alt={fullName}
                className="object-cover"
              />
              <AvatarFallback className="text-xl font-bold">
                {teamAbbrev ?? "NHL"}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                {player.sweaterNumber != null && (
                  <Badge
                    variant="default"
                    className="border-0 tabular-nums"
                    style={{
                      backgroundColor: teamBarColor,
                      color: getContrastTextColor(teamBarColor),
                    }}
                  >
                    #{player.sweaterNumber}
                  </Badge>
                )}
                {player.position && (
                  <Badge variant="secondary">{player.position}</Badge>
                )}
                {teamAbbrev && (
                  <Link
                    href={`/teams/${teamAbbrev}`}
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-card/90 py-0.5 pl-0.5 pr-2.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <TeamLogoBadge
                      abbrev={teamAbbrev}
                      size="xs"
                      alt={teamAbbrev}
                    />
                    <span>{player.fullTeamName?.default ?? teamAbbrev}</span>
                  </Link>
                )}
              </div>

              <h1 className="truncate text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                {fullName}
              </h1>

              <p className="text-xs text-muted-foreground">
                {isMetric && player.heightInCentimeters
                  ? `${player.heightInCentimeters} cm`
                  : formatHeightInches(player.heightInInches)}{" "}
                •{" "}
                {isMetric && player.weightInKilograms
                  ? `${player.weightInKilograms} kg`
                  : player.weightInPounds
                    ? `${player.weightInPounds} lb`
                    : "—"}{" "}
                •{" "}
                {isGoalie ? "Catches" : "Shoots"}{" "}
                {player.shootsCatches ?? "—"}
                {age != null ? ` • Age ${age}` : ""}
                {birthplace ? ` • ${birthplace}` : ""}
              </p>
              <p className="text-[0.6875rem] text-muted-foreground">
                Draft: {draftLabel}
              </p>
            </div>
          </div>
        </div>

        {/* Season stat strip */}
        {currentStats && (
          <>
            <Separator />
            <div className="flex flex-wrap items-center justify-between gap-3 bg-muted/25 px-5 py-2 text-[0.6875rem] font-semibold tracking-tight text-muted-foreground">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  {formatSeasonLabel(player.featuredStats?.season)} Regular Season
                </span>
                {gp > 0 && (
                  <div className="inline-flex items-center gap-2 font-medium">
                    <Progress
                      value={gp}
                      max={NHL_REGULAR_SEASON_GAMES}
                      size="xs"
                      indicatorColor={teamBarColor}
                      ariaLabel="Player season games played progress"
                      className="w-20"
                    />
                    <span className="tabular-nums">
                      {gp}/{NHL_REGULAR_SEASON_GAMES} GP
                    </span>
                  </div>
                )}
              </div>
              {showPace && (
                <span className="font-medium text-primary tabular-nums">
                  {isGoalie
                    ? `On pace (${NHL_REGULAR_SEASON_GAMES} GP): ${paceWins ?? 0} W • ${paceShutouts ?? 0} SO`
                    : `On pace (${NHL_REGULAR_SEASON_GAMES} GP): ${paceGoals ?? 0} G • ${paceAssists ?? 0} A • ${pacePoints ?? 0} PTS`}
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 divide-x divide-y divide-border border-t border-border sm:grid-cols-6 sm:divide-y-0">
              {headlineCards.map((stat) => (
                <div key={stat.label} className="px-4 py-3 text-center">
                  <div className="text-[0.6875rem] font-medium text-muted-foreground">
                    {stat.label}
                  </div>
                  <div className="mt-0.5 text-lg font-extrabold tabular-nums text-foreground">
                    {stat.value}
                  </div>
                  {stat.pace && (
                    <div className="mt-0.5 text-[0.625rem] font-semibold text-primary tabular-nums">
                      {stat.pace}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      {/* Awards strip if present */}
      {player.awards && player.awards.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {player.awards.map((award, idx) => (
            <Badge
              key={idx}
              variant="outline"
              className="gap-1.5 bg-card px-2.5 py-1 text-xs"
            >
              <Award className="size-3.5 text-amber-500" />
              <span>{award.trophy?.default}</span>
              {award.seasons && award.seasons.length > 1 && (
                <span className="text-muted-foreground">
                  ×{award.seasons.length}
                </span>
              )}
            </Badge>
          ))}
        </div>
      )}

      {/* Deep-Dive Profile Tabs */}
      <Tabs defaultValue="gamelog" className="space-y-5">
        <div className="no-scrollbar overflow-x-auto pb-0.5">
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
          </TabsList>
        </div>

        <TabsContent value="gamelog">
          <PlayerGameLog games={effectiveLog} isGoalie={isGoalie} />
        </TabsContent>

        <TabsContent value="standard">
          <PlayerAdvancedStats
            playerId={player.playerId}
            isGoalie={isGoalie}
            section="standard"
            initialRegularSeason={initialAdvancedStats}
          />
        </TabsContent>

        <TabsContent value="analytics">
          <PlayerAdvancedStats
            playerId={player.playerId}
            isGoalie={isGoalie}
            section="analytics"
            initialRegularSeason={initialAdvancedStats}
          />
        </TabsContent>

        <TabsContent value="edge">
          <PlayerEdgePanel
            playerId={player.playerId}
            isGoalie={isGoalie}
            skaterEdge={skaterEdge}
            goalieEdge={goalieEdge}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
