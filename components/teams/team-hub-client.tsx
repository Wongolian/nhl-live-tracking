"use client";

import { useMemo, useState, ViewTransition } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  History,
  List,
  Scale,
  Star,
} from "lucide-react";
import useSWR from "swr";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { Progress } from "@/components/ui/progress";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { teamArchiveKey } from "@/lib/cacheKeys";
import { setStoredFavoriteTeam, useFavoriteTeam } from "@/lib/favorites";
import { jsonFetcher } from "@/lib/fetcher";
import {
  calculateAge,
  formatGaa,
  formatHeightInches,
  formatPct,
  formatPlusMinus,
  formatSavePct,
  formatSeasonLabel,
  formatSecondsToToi,
} from "@/lib/formatters";
import {
  getFinalPeriodLabel,
  isGameFinished,
  isGameLive,
} from "@/lib/gameStatus";
import {
  NHL_REGULAR_SEASON_GAMES,
  projectSeasonPace,
} from "@/lib/schedule-strength";
import type { EspnInjuryItem } from "@/lib/espn/nhl";
import type {
  EdgeTeamDetail,
  NhlClubRosterResponse,
  NhlClubScheduleResponse,
  NhlClubSkaterStat,
  NhlClubStatsResponse,
  NhlClubStatsSeasonEntry,
  NhlRosterPlayer,
  NhlScheduleGame,
  NhlStandingsTeam,
  TeamLeagueAnalytics,
} from "@/lib/nhl";
import { getTeamBarColor, getTeamLogoUrl, type NhlTeam } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import { InjuryReportCard } from "./injury-report-card";

const TeamEdgePanel = dynamic(
  () => import("./team-edge-panel").then((m) => m.TeamEdgePanel),
  {
    ssr: false,
    loading: () => <Skeleton className="h-72 w-full rounded-xl" />,
  }
);

const TeamMonthlyCalendar = dynamic(
  () => import("./team-monthly-calendar").then((m) => m.TeamMonthlyCalendar),
  {
    ssr: false,
    loading: () => <Skeleton className="h-72 w-full rounded-xl" />,
  }
);

type ClubSkaterSortKey =
  | "gamesPlayed"
  | "goals"
  | "assists"
  | "points"
  | "plusMinus"
  | "powerPlayGoals"
  | "gameWinningGoals"
  | "shots"
  | "shootingPctg"
  | "avgTimeOnIcePerGame"
  | "penaltyMinutes";

const SKATER_COLS: { key: ClubSkaterSortKey; label: string }[] = [
  { key: "gamesPlayed", label: "GP" },
  { key: "goals", label: "G" },
  { key: "assists", label: "A" },
  { key: "points", label: "P" },
  { key: "plusMinus", label: "+/-" },
  { key: "powerPlayGoals", label: "PPG" },
  { key: "gameWinningGoals", label: "GWG" },
  { key: "shots", label: "S" },
  { key: "shootingPctg", label: "S%" },
  { key: "avgTimeOnIcePerGame", label: "TOI/GP" },
  { key: "penaltyMinutes", label: "PIM" },
];

const GAME_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

function RosterGroupCard({
  title,
  players,
  teamAbbrev,
}: {
  title: string;
  players: NhlRosterPlayer[];
  teamAbbrev: string;
}) {
  if (players.length === 0) return null;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="px-4 pt-3.5 pb-2.5">
        <CardTitle className="text-sm">
          {title}{" "}
          <span className="font-normal text-muted-foreground">
            ({players.length})
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="px-0 pt-0 pb-2">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-10 pl-4">#</TableHead>
              <TableHead className="sticky left-0 z-10 bg-card/95 pr-2 backdrop-blur-xs">
                Player
              </TableHead>
              <TableHead className="text-center">Pos</TableHead>
              <TableHead className="text-center">Sh/C</TableHead>
              <TableHead className="text-right">Ht</TableHead>
              <TableHead className="text-right">Wt</TableHead>
              <TableHead className="text-right">Age</TableHead>
              <TableHead className="pr-4">Birthplace</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {players.map((p) => {
              const name = `${p.firstName?.default ?? ""} ${
                p.lastName?.default ?? ""
              }`.trim();
              const birthplace = [
                p.birthCity?.default,
                p.birthStateProvince?.default,
                p.birthCountry,
              ]
                .filter(Boolean)
                .join(", ");
              const age = calculateAge(p.birthDate);

              return (
                <TableRow key={p.id}>
                  <TableCell className="pl-4 text-muted-foreground">
                    {p.sweaterNumber ?? "—"}
                  </TableCell>
                  <TableCell className="sticky left-0 z-10 bg-card/95 pr-2 backdrop-blur-xs">
                    <Link
                      href={`/player/${p.id}`}
                      className="group inline-flex items-center gap-3 font-semibold text-foreground hover:text-primary"
                    >
                      <Avatar className="size-10 shrink-0 border border-border/80 bg-muted/55 dark:border-border">
                        <AvatarImage
                          src={p.headshot}
                          alt={name}
                          className="object-cover"
                        />
                        <AvatarFallback className="text-xs font-bold">
                          {teamAbbrev}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate text-sm">{name}</span>
                    </Link>
                  </TableCell>
                  <TableCell className="text-center text-muted-foreground">
                    {p.positionCode ?? "—"}
                  </TableCell>
                  <TableCell className="text-center text-muted-foreground">
                    {p.shootsCatches ?? "—"}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {formatHeightInches(p.heightInInches)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {p.weightInPounds ? `${p.weightInPounds} lb` : "—"}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {age ?? "—"}
                  </TableCell>
                  <TableCell className="pr-4 text-muted-foreground">
                    {birthplace || "—"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function ScheduleGameRow({
  game,
  teamAbbrev,
}: {
  game: NhlScheduleGame;
  teamAbbrev: string;
}) {
  const isHome = game.homeTeam.abbrev === teamAbbrev;
  const opponent = isHome ? game.awayTeam : game.homeTeam;

  const finished = isGameFinished(game);
  const live = isGameLive(game);
  const myScore = isHome ? game.homeTeam.score : game.awayTeam.score;
  const oppScore = isHome ? game.awayTeam.score : game.homeTeam.score;
  const won =
    finished && myScore != null && oppScore != null && myScore > oppScore;
  const lostOt =
    finished &&
    !won &&
    (game.gameOutcome?.lastPeriodType === "OT" ||
      game.gameOutcome?.lastPeriodType === "SO");

  return (
    <Link
      href={`/game/${game.id}`}
      className="group flex items-center justify-between gap-3 px-4 py-2.5 text-xs transition-colors hover:bg-accent/55"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="w-20 shrink-0 font-medium tabular-nums text-muted-foreground">
          {game.gameDate}
        </span>

        <Badge variant="outline" className="w-8 justify-center px-1 text-[0.625rem]">
          {isHome ? "vs" : "@"}
        </Badge>

        <div className="flex min-w-0 items-center gap-2.5">
          <TeamLogoBadge
            abbrev={opponent.abbrev}
            logoUrl={opponent.logo}
            size="sm"
            alt={opponent.abbrev}
          />
          <span className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
            {opponent.placeName?.default ?? opponent.abbrev}{" "}
            {opponent.commonName?.default ?? ""}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 tabular-nums">
        {finished ? (
          <>
            <Badge
              variant={won ? "success" : lostOt ? "warning" : "live"}
              className="w-9 justify-center px-1.5"
            >
              {won ? "W" : lostOt ? "OTL" : "L"}
            </Badge>
            <span className="min-w-12 text-right font-bold text-foreground">
              {myScore ?? 0}–{oppScore ?? 0}
            </span>
            <span className="hidden w-16 text-right text-[0.6875rem] text-muted-foreground sm:inline">
              {getFinalPeriodLabel(game)}
            </span>
          </>
        ) : live ? (
          <Badge variant="live-solid">
            LIVE {myScore ?? 0}–{oppScore ?? 0}
          </Badge>
        ) : (
          <Badge variant="secondary">
            <LocalDateTime
              iso={game.startTimeUTC}
              options={GAME_TIME_OPTIONS}
              fallback="TBD"
            />
          </Badge>
        )}
      </div>
    </Link>
  );
}

export function TeamHubClient({
  team,
  standing,
  allStandings = [],
  teamEdge = null,
  injuries = [],
  clubStats,
  roster,
  schedule,
  availableSeasons = [],
  teamAnalytics = null,
}: {
  team: NhlTeam;
  standing: NhlStandingsTeam | null;
  allStandings?: NhlStandingsTeam[];
  teamEdge?: EdgeTeamDetail | null;
  injuries?: EspnInjuryItem[];
  clubStats: NhlClubStatsResponse | null;
  roster: NhlClubRosterResponse | null;
  schedule: NhlClubScheduleResponse | null;
  availableSeasons?: NhlClubStatsSeasonEntry[];
  teamAnalytics?: TeamLeagueAnalytics | null;
}) {
  const isDark = useIsDarkTheme();
  const favoriteTeam = useFavoriteTeam();
  const isFav = favoriteTeam === team.abbrev;

  const [sortKey, setSortKey] = useState<ClubSkaterSortKey>("points");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [skaterPosFilter, setSkaterPosFilter] = useState<
    "all" | "forwards" | "defense"
  >("all");
  const [selectedSeason, setSelectedSeason] = useState<string>("current");
  const [selectedGameType, setSelectedGameType] = useState<2 | 3>(2);
  const [scheduleView, setScheduleView] = useState<"calendar" | "list">(
    "calendar"
  );

  const recentSeasons = useMemo(
    () =>
      [...availableSeasons]
        .sort((a, b) => b.season - a.season)
        .slice(0, 15),
    [availableSeasons]
  );

  const isArchiveMode =
    selectedSeason !== "current" || selectedGameType !== 2;
  const archiveSeasonId =
    selectedSeason === "current"
      ? String(clubStats?.season ?? recentSeasons[0]?.season ?? "")
      : selectedSeason;

  const { data: archiveData, isLoading: archiveLoading } = useSWR<{
    season: string;
    gameType: 2 | 3;
    clubStats: NhlClubStatsResponse | null;
    roster: NhlClubRosterResponse | null;
  }>(
    isArchiveMode && /^\d{8}$/.test(archiveSeasonId)
      ? teamArchiveKey(team.abbrev, archiveSeasonId, selectedGameType)
      : null,
    jsonFetcher,
    { revalidateOnFocus: false, dedupingInterval: 60000 }
  );

  const activeClubStats = isArchiveMode
    ? (archiveData?.clubStats ?? null)
    : clubStats;
  const activeRoster = isArchiveMode
    ? (archiveData?.roster ?? roster)
    : roster;

  const activeSeasonEntry = useMemo(
    () =>
      recentSeasons.find((s) => String(s.season) === archiveSeasonId) ?? null,
    [recentSeasons, archiveSeasonId]
  );
  const hasPlayoffsForSeason = activeSeasonEntry
    ? activeSeasonEntry.gameTypes.includes(3)
    : true;

  const logo = getTeamLogoUrl(team.abbrev, isDark ? "dark" : "light");
  const teamBarColor = getTeamBarColor(team.abbrev, isDark);

  const sortedSkaters = useMemo(() => {
    const raw = activeClubStats?.skaters ?? [];
    const filtered =
      skaterPosFilter === "all"
        ? raw
        : skaterPosFilter === "defense"
          ? raw.filter((p) => p.positionCode === "D")
          : raw.filter((p) => p.positionCode !== "D");
    const dir = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a: NhlClubSkaterStat, b: NhlClubSkaterStat) => {
      const diff = Number(a[sortKey] ?? 0) - Number(b[sortKey] ?? 0);
      if (diff !== 0) return diff * dir;
      return (b.points ?? 0) - (a.points ?? 0);
    });
  }, [activeClubStats?.skaters, skaterPosFilter, sortKey, sortDir]);

  const teamLeaders = useMemo(() => {
    const skaters = activeClubStats?.skaters ?? [];
    const goalies = activeClubStats?.goalies ?? [];
    const topPoints =
      skaters.length > 0
        ? [...skaters].sort((a, b) => (b.points ?? 0) - (a.points ?? 0))[0]
        : null;
    const topGoals =
      skaters.length > 0
        ? [...skaters].sort((a, b) => (b.goals ?? 0) - (a.goals ?? 0))[0]
        : null;
    const topGoalie =
      goalies.length > 0
        ? [...goalies].sort((a, b) => (b.wins ?? 0) - (a.wins ?? 0))[0]
        : null;
    return { topPoints, topGoals, topGoalie };
  }, [activeClubStats?.skaters, activeClubStats?.goalies]);

  const handleSort = (key: ClubSkaterSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const { upcomingGames, recentGames } = useMemo(() => {
    // Exclude preseason games (gameType === 1) so club schedule cards show regular/postseason slates only.
    const games = (schedule?.games ?? []).filter((g) => g.gameType !== 1);
    const finished = games.filter(isGameFinished).reverse().slice(0, 15);
    const upcoming = games.filter((g) => !isGameFinished(g)).slice(0, 15);
    return { upcomingGames: upcoming, recentGames: finished };
  }, [schedule?.games]);

  const kpis = standing
    ? [
        {
          label: "Record",
          value: `${standing.wins}-${standing.losses}-${standing.otLosses}`,
        },
        { label: "Points", value: String(standing.points) },
        { label: "Division", value: `#${standing.divisionSequence}` },
        {
          label: "Goal Diff",
          value:
            standing.goalDifferential > 0
              ? `+${standing.goalDifferential}`
              : String(standing.goalDifferential),
        },
        {
          label: "L10",
          value: `${standing.l10Wins}-${standing.l10Losses}-${standing.l10OtLosses}`,
        },
        {
          label: "Streak",
          value:
            standing.streakCode && standing.streakCount
              ? `${standing.streakCode}${standing.streakCount}`
              : "—",
        },
      ]
    : [];

  const teamGp = standing
    ? (standing.gamesPlayed ?? standing.wins + standing.losses + standing.otLosses)
    : 0;
  const teamPointsPace =
    standing && teamGp >= 5
      ? Math.round((standing.points / teamGp) * NHL_REGULAR_SEASON_GAMES)
      : null;
  const nextGame = upcomingGames[0] ?? null;
  const nextGameOpponent = nextGame
    ? nextGame.awayTeam.abbrev === team.abbrev
      ? `@ ${nextGame.homeTeam.abbrev}`
      : `vs ${nextGame.awayTeam.abbrev}`
    : null;

  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-3 sm:px-5 lg:px-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/teams" transitionTypes={["nav-back"]}>
                Teams
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{team.fullName}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Hero Team Banner */}
      <Card
        style={
          isDark
            ? {
                backgroundImage: `linear-gradient(115deg, ${teamBarColor}2e 0%, ${teamBarColor}0c 48%, transparent 78%)`,
              }
            : undefined
        }
        className="relative overflow-hidden"
      >
        {!isDark && (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1.5"
            style={{ backgroundColor: teamBarColor }}
          />
        )}
        {logo && (
          <Image
            src={logo}
            alt=""
            width={220}
            height={220}
            unoptimized
            aria-hidden="true"
            className="pointer-events-none absolute -right-4 top-1/2 hidden size-48 -translate-y-1/2 object-contain opacity-[0.06] sm:block"
          />
        )}
        <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-center gap-4 sm:gap-5">
            <ViewTransition name={`team-crest-${team.abbrev}`} share="morph">
              <TeamLogoBadge
                abbrev={team.abbrev}
                size="2xl"
                shape="circle"
                alt={team.fullName}
              />
            </ViewTransition>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{team.division} Division</Badge>
                {standing && (
                  <Badge variant="outline" className="tabular-nums">
                    #{standing.divisionSequence} Div • #{standing.leagueSequence} NHL
                  </Badge>
                )}
                {nextGame && nextGameOpponent && (
                  <Link
                    href={`/game/${nextGame.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                  >
                    <span>Next: {nextGameOpponent}</span>
                    <span className="text-muted-foreground tabular-nums">
                      <LocalDateTime
                        iso={nextGame.startTimeUTC}
                        options={GAME_TIME_OPTIONS}
                        fallback="TBD"
                      />
                    </span>
                  </Link>
                )}
              </div>
              <h1 className="text-balance truncate text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                {team.fullName}
              </h1>
              <p className="text-xs text-muted-foreground">
                {team.conference} Conference
                {teamPointsPace != null && (
                  <span className="ml-2 font-semibold text-primary tabular-nums">
                    • On pace for {teamPointsPace} PTS ({NHL_REGULAR_SEASON_GAMES} GP)
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href={`/compare?mode=teams&ta=${team.abbrev}`}>
                <Scale className="size-3.5" />
                Compare Team
              </Link>
            </Button>
            <Button
              type="button"
              variant={isFav ? "default" : "outline"}
              size="sm"
              onClick={() => setStoredFavoriteTeam(isFav ? null : team.abbrev)}
              className="gap-1.5"
            >
              <Star className={cn("size-4", isFav && "fill-current")} />
              {isFav ? "Favorite team" : "Set as favorite"}
            </Button>
          </div>
        </div>

        {kpis.length > 0 && (
          <>
            <Separator />
            {teamGp > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/20 px-5 py-2 text-[0.6875rem] font-medium text-muted-foreground">
                <span className="tabular-nums">
                  Season progress: {teamGp} / {NHL_REGULAR_SEASON_GAMES} GP (
                  {Math.min(100, Math.round((teamGp / NHL_REGULAR_SEASON_GAMES) * 100))}%)
                </span>
                <Progress
                  value={teamGp}
                  max={NHL_REGULAR_SEASON_GAMES}
                  size="xs"
                  indicatorColor={teamBarColor}
                  ariaLabel="Team season games played progress"
                  className="max-w-44"
                />
              </div>
            )}
            <div className="grid grid-cols-3 divide-x divide-y divide-border bg-muted/35 dark:bg-muted/25 sm:grid-cols-6 sm:divide-y-0">
              {kpis.map((item) => {
                const isPosDiff =
                  item.label === "Goal Diff" && item.value.startsWith("+");
                const isNegDiff =
                  item.label === "Goal Diff" && item.value.startsWith("-");
                const isWinStreak =
                  item.label === "Streak" && item.value.startsWith("W");
                const isLossStreak =
                  item.label === "Streak" && item.value.startsWith("L");
                return (
                  <div key={item.label} className="px-4 py-3 text-center">
                    <div className="text-[0.6875rem] font-medium text-muted-foreground">
                      {item.label}
                    </div>
                    <div
                      className={cn(
                        "mt-0.5 text-base font-bold tabular-nums",
                        isPosDiff || isWinStreak
                          ? "text-success"
                          : isNegDiff || isLossStreak
                            ? "text-destructive"
                            : "text-foreground"
                      )}
                      style={
                        item.label === "Points"
                          ? { color: teamBarColor }
                          : undefined
                      }
                    >
                      {item.value}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

      {/* Hub tabs */}
      <Tabs defaultValue="stats" className="space-y-5">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="stats">Season stats</TabsTrigger>
          <TabsTrigger value="edge">EDGE &amp; Analytics</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
          <TabsTrigger value="roster" className="gap-1.5">
            Roster
            {injuries.length > 0 && (
              <span className="rounded-full bg-destructive/15 px-1.5 py-0.5 text-[0.625rem] font-bold text-destructive tabular-nums">
                {injuries.length} IR
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="edge">
          <TeamEdgePanel
            team={team}
            standing={standing}
            teamEdge={teamEdge}
            teamAnalytics={teamAnalytics}
            scheduleGames={schedule?.games ?? []}
            allStandings={allStandings}
          />
        </TabsContent>

        <TabsContent value="stats" className="space-y-5">
          {recentSeasons.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <History className="size-3.5 text-primary" />
                <span>Club Archive</span>
                {isArchiveMode && (
                  <Badge variant="secondary" className="text-[0.625rem]">
                    Archive
                  </Badge>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={selectedSeason}
                  onValueChange={(val) => {
                    setSelectedSeason(val);
                    setSelectedGameType(2);
                  }}
                >
                  <SelectTrigger className="h-8 w-40 text-xs">
                    <SelectValue placeholder="Season" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="current">Current Season</SelectItem>
                    {recentSeasons.map((s) => (
                      <SelectItem key={s.season} value={String(s.season)}>
                        {formatSeasonLabel(s.season)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <SegmentedControl
                  ariaLabel="Select season type"
                  value={String(selectedGameType)}
                  onValueChange={(val) =>
                    setSelectedGameType(val === "3" ? 3 : 2)
                  }
                  options={[
                    { value: "2", label: "Regular" },
                    {
                      value: "3",
                      label: "Playoffs",
                      disabled: !hasPlayoffsForSeason,
                    },
                  ]}
                />
              </div>
            </div>
          )}

          {isArchiveMode && archiveLoading ? (
            <Skeleton className="h-80 w-full rounded-xl" />
          ) : (
            <>
              {(teamLeaders.topPoints ||
                teamLeaders.topGoals ||
                teamLeaders.topGoalie) && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {teamLeaders.topPoints && (() => {
                    const p = teamLeaders.topPoints;
                    const name = `${p.firstName?.default ?? ""} ${
                      p.lastName?.default ?? ""
                    }`.trim();
                    const pace =
                      !isArchiveMode && (p.gamesPlayed ?? 0) >= 5
                        ? projectSeasonPace(p.points, p.gamesPlayed)
                        : null;
                    return (
                      <Link
                        href={`/player/${p.playerId}`}
                        style={{ borderLeftColor: teamBarColor }}
                        className="group flex items-center gap-3.5 rounded-xl border border-border border-l-4 bg-card p-3.5 shadow-2xs transition-colors hover:border-primary/40 hover:bg-muted/25"
                      >
                        <Avatar
                          className={cn(
                            "size-16 shrink-0 border",
                            !isDark && "border-border/80 bg-muted/55"
                          )}
                          style={
                            isDark
                              ? {
                                  borderColor: `${teamBarColor}55`,
                                  backgroundColor: `${teamBarColor}18`,
                                }
                              : undefined
                          }
                        >
                          <AvatarImage
                            src={p.headshot}
                            alt={name}
                            className="object-cover"
                          />
                          <AvatarFallback className="text-xs font-bold">
                            {team.abbrev}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <div className="text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
                            Points Leader
                          </div>
                          <div className="truncate text-sm font-bold text-foreground group-hover:text-primary">
                            {name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-baseline gap-2 tabular-nums">
                            <span
                              className="text-lg font-extrabold"
                              style={{ color: teamBarColor }}
                            >
                              {p.points ?? 0} PTS
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {p.goals ?? 0}G • {p.assists ?? 0}A
                            </span>
                          </div>
                          {pace != null && (
                            <div className="text-[0.6875rem] font-medium text-primary tabular-nums">
                              {pace} PTS pace
                            </div>
                          )}
                        </div>
                      </Link>
                    );
                  })()}

                  {teamLeaders.topGoals && (() => {
                    const p = teamLeaders.topGoals;
                    const name = `${p.firstName?.default ?? ""} ${
                      p.lastName?.default ?? ""
                    }`.trim();
                    const pace =
                      !isArchiveMode && (p.gamesPlayed ?? 0) >= 5
                        ? projectSeasonPace(p.goals, p.gamesPlayed)
                        : null;
                    return (
                      <Link
                        href={`/player/${p.playerId}`}
                        style={{ borderLeftColor: teamBarColor }}
                        className="group flex items-center gap-3.5 rounded-xl border border-border border-l-4 bg-card p-3.5 shadow-2xs transition-colors hover:border-primary/40 hover:bg-muted/25"
                      >
                        <Avatar
                          className={cn(
                            "size-16 shrink-0 border",
                            !isDark && "border-border/80 bg-muted/55"
                          )}
                          style={
                            isDark
                              ? {
                                  borderColor: `${teamBarColor}55`,
                                  backgroundColor: `${teamBarColor}18`,
                                }
                              : undefined
                          }
                        >
                          <AvatarImage
                            src={p.headshot}
                            alt={name}
                            className="object-cover"
                          />
                          <AvatarFallback className="text-xs font-bold">
                            {team.abbrev}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <div className="text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
                            Goals Leader
                          </div>
                          <div className="truncate text-sm font-bold text-foreground group-hover:text-primary">
                            {name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-baseline gap-2 tabular-nums">
                            <span
                              className="text-lg font-extrabold"
                              style={{ color: teamBarColor }}
                            >
                              {p.goals ?? 0} G
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {p.shots ?? 0} SOG • {formatPct(p.shootingPctg)}
                            </span>
                          </div>
                          {pace != null && (
                            <div className="text-[0.6875rem] font-medium text-primary tabular-nums">
                              {pace} G pace
                            </div>
                          )}
                        </div>
                      </Link>
                    );
                  })()}

                  {teamLeaders.topGoalie && (() => {
                    const g = teamLeaders.topGoalie;
                    const name = `${g.firstName?.default ?? ""} ${
                      g.lastName?.default ?? ""
                    }`.trim();
                    return (
                      <Link
                        href={`/player/${g.playerId}`}
                        style={{ borderLeftColor: teamBarColor }}
                        className="group flex items-center gap-3.5 rounded-xl border border-border border-l-4 bg-card p-3.5 shadow-2xs transition-colors hover:border-primary/40 hover:bg-muted/25"
                      >
                        <Avatar
                          className={cn(
                            "size-16 shrink-0 border",
                            !isDark && "border-border/80 bg-muted/55"
                          )}
                          style={
                            isDark
                              ? {
                                  borderColor: `${teamBarColor}55`,
                                  backgroundColor: `${teamBarColor}18`,
                                }
                              : undefined
                          }
                        >
                          <AvatarImage
                            src={g.headshot}
                            alt={name}
                            className="object-cover"
                          />
                          <AvatarFallback className="text-xs font-bold">
                            {team.abbrev}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <div className="text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
                            Top Goalie
                          </div>
                          <div className="truncate text-sm font-bold text-foreground group-hover:text-primary">
                            {name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-baseline gap-2 tabular-nums">
                            <span
                              className="text-lg font-extrabold"
                              style={{ color: teamBarColor }}
                            >
                              {g.wins ?? 0} W
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {formatSavePct(g.savePercentage, g.shotsAgainst)} SV% •{" "}
                              {formatGaa(g.goalsAgainstAverage)} GAA
                            </span>
                          </div>
                          <div className="text-[0.6875rem] font-medium text-muted-foreground tabular-nums">
                            {g.gamesStarted ?? g.gamesPlayed ?? 0} GS • {g.shutouts ?? 0} SO
                          </div>
                        </div>
                      </Link>
                    );
                  })()}
                </div>
              )}

              {sortedSkaters.length > 0 && (
            <Card className="overflow-hidden">
              <CardHeader className="flex-col gap-2.5 px-4 pt-4 pb-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Skater stats</CardTitle>
                  <CardDescription>
                    Click any column to sort • Click any player for profile
                  </CardDescription>
                </div>
                <SegmentedControl
                  ariaLabel="Filter skaters by position"
                  value={skaterPosFilter}
                  onValueChange={setSkaterPosFilter}
                  options={[
                    { value: "all", label: "All" },
                    { value: "forwards", label: "Forwards" },
                    { value: "defense", label: "Defense" },
                  ]}
                />
              </CardHeader>
              <CardContent className="px-0 pt-0 pb-2">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="sticky left-0 z-10 bg-card/95 pl-4 pr-2 backdrop-blur-xs">
                        Player
                      </TableHead>
                      <TableHead className="text-center">POS</TableHead>
                      {SKATER_COLS.map((col, idx) => {
                        const isActive = sortKey === col.key;
                        return (
                          <TableHead
                            key={col.key}
                            aria-sort={
                              isActive
                                ? sortDir === "desc"
                                  ? "descending"
                                  : "ascending"
                                : "none"
                            }
                            className={cn(
                              "px-2 text-right",
                              isActive && "bg-muted/35",
                              idx === SKATER_COLS.length - 1 && "pr-4"
                            )}
                          >
                            <button
                              type="button"
                              onClick={() => handleSort(col.key)}
                              className={cn(
                                "inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 transition-colors",
                                isActive
                                  ? "font-bold text-foreground"
                                  : "hover:text-foreground"
                              )}
                            >
                              <span>{col.label}</span>
                              {isActive &&
                                (sortDir === "desc" ? (
                                  <ArrowDown className="size-3" />
                                ) : (
                                  <ArrowUp className="size-3" />
                                ))}
                            </button>
                          </TableHead>
                        );
                      })}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedSkaters.map((p) => {
                      const name = `${p.firstName?.default ?? ""} ${
                        p.lastName?.default ?? ""
                      }`.trim();
                      return (
                        <TableRow key={p.playerId}>
                          <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 pr-2 backdrop-blur-xs">
                            <Link
                              href={`/player/${p.playerId}`}
                              className="inline-flex items-center gap-2.5 font-semibold text-foreground hover:text-primary"
                            >
                              <Avatar
                                className={cn(
                                  "size-10 shrink-0 border",
                                  !isDark && "border-border/80 bg-muted/55"
                                )}
                                style={
                                  isDark
                                    ? {
                                        borderColor: `${teamBarColor}55`,
                                        backgroundColor: `${teamBarColor}18`,
                                      }
                                    : undefined
                                }
                              >
                                <AvatarImage
                                  src={p.headshot}
                                  alt={name}
                                  className="object-cover"
                                />
                                <AvatarFallback className="text-xs font-bold">
                                  {team.abbrev}
                                </AvatarFallback>
                              </Avatar>
                              <span className="max-w-44 truncate text-sm">
                                {name}
                              </span>
                            </Link>
                          </TableCell>
                          <TableCell className="text-center text-muted-foreground">
                            {p.positionCode ?? "—"}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "px-2 text-right tabular-nums text-muted-foreground",
                              sortKey === "gamesPlayed" && "bg-muted/25"
                            )}
                          >
                            {p.gamesPlayed ?? 0}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "px-2 text-right tabular-nums text-foreground",
                              sortKey === "goals" && "bg-muted/25 font-semibold"
                            )}
                          >
                            {p.goals ?? 0}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "px-2 text-right tabular-nums text-foreground",
                              sortKey === "assists" && "bg-muted/25 font-semibold"
                            )}
                          >
                            {p.assists ?? 0}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "px-2 text-right font-bold tabular-nums text-foreground",
                              sortKey === "points" && "bg-muted/25"
                            )}
                          >
                            {p.points ?? 0}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "px-2 text-right font-medium tabular-nums",
                              (p.plusMinus ?? 0) > 0
                                ? "text-success"
                                : (p.plusMinus ?? 0) < 0
                                  ? "text-destructive"
                                  : "text-muted-foreground",
                              sortKey === "plusMinus" && "bg-muted/25"
                            )}
                          >
                            {formatPlusMinus(p.plusMinus)}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "px-2 text-right tabular-nums text-muted-foreground",
                              sortKey === "powerPlayGoals" && "bg-muted/25"
                            )}
                          >
                            {p.powerPlayGoals ?? 0}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "px-2 text-right tabular-nums text-muted-foreground",
                              sortKey === "gameWinningGoals" && "bg-muted/25"
                            )}
                          >
                            {p.gameWinningGoals ?? 0}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "px-2 text-right tabular-nums text-muted-foreground",
                              sortKey === "shots" && "bg-muted/25"
                            )}
                          >
                            {p.shots ?? 0}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "px-2 text-right tabular-nums text-muted-foreground",
                              sortKey === "shootingPctg" && "bg-muted/25"
                            )}
                          >
                            {formatPct(p.shootingPctg)}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "px-2 text-right tabular-nums text-muted-foreground",
                              sortKey === "avgTimeOnIcePerGame" && "bg-muted/25"
                            )}
                          >
                            {formatSecondsToToi(p.avgTimeOnIcePerGame)}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "pl-2 pr-4 text-right tabular-nums text-muted-foreground",
                              sortKey === "penaltyMinutes" && "bg-muted/25"
                            )}
                          >
                            {p.penaltyMinutes ?? 0}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {activeClubStats?.goalies && activeClubStats.goalies.length > 0 && (
            <Card className="overflow-hidden">
              <CardHeader className="px-4 pt-4 pb-2.5">
                <CardTitle>Goalie stats</CardTitle>
              </CardHeader>
              <CardContent className="px-0 pt-0 pb-2">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="sticky left-0 z-10 bg-card/95 pl-4 pr-2 backdrop-blur-xs">
                        Goalie
                      </TableHead>
                      <TableHead className="text-right">GP</TableHead>
                      <TableHead className="text-right">GS</TableHead>
                      <TableHead className="text-right">W</TableHead>
                      <TableHead className="text-right">L</TableHead>
                      <TableHead className="text-right">OT</TableHead>
                      <TableHead className="text-right">GAA</TableHead>
                      <TableHead className="text-right">SV%</TableHead>
                      <TableHead className="text-right">SO</TableHead>
                      <TableHead className="pr-4 text-right">SV / SA</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeClubStats.goalies.map((g) => {
                      const name = `${g.firstName?.default ?? ""} ${
                        g.lastName?.default ?? ""
                      }`.trim();
                      return (
                        <TableRow key={g.playerId}>
                          <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 pr-2 backdrop-blur-xs">
                            <Link
                              href={`/player/${g.playerId}`}
                              className="inline-flex items-center gap-2.5 font-semibold text-foreground hover:text-primary"
                            >
                              <Avatar
                                className={cn(
                                  "size-10 shrink-0 border",
                                  !isDark && "border-border/80 bg-muted/55"
                                )}
                                style={
                                  isDark
                                    ? {
                                        borderColor: `${teamBarColor}55`,
                                        backgroundColor: `${teamBarColor}18`,
                                      }
                                    : undefined
                                }
                              >
                                <AvatarImage
                                  src={g.headshot}
                                  alt={name}
                                  className="object-cover"
                                />
                                <AvatarFallback className="text-xs font-bold">
                                  {team.abbrev}
                                </AvatarFallback>
                              </Avatar>
                              <span className="text-sm">{name}</span>
                            </Link>
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {g.gamesPlayed ?? 0}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {g.gamesStarted ?? 0}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-foreground">
                            {g.wins ?? 0}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {g.losses ?? 0}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {g.overtimeLosses ?? 0}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-foreground">
                            {formatGaa(g.goalsAgainstAverage)}
                          </TableCell>
                          <TableCell className="text-right font-bold text-foreground">
                            {formatSavePct(g.savePercentage, g.shotsAgainst)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {g.shutouts ?? 0}
                          </TableCell>
                          <TableCell className="pr-4 text-right text-muted-foreground">
                            {g.saves ?? 0} / {g.shotsAgainst ?? 0}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
            </>
          )}
        </TabsContent>

        <TabsContent value="schedule" className="space-y-4">
          <div className="flex items-center justify-end gap-1">
            <SegmentedControl
              ariaLabel="Select schedule view"
              value={scheduleView}
              onValueChange={setScheduleView}
              options={[
                {
                  value: "calendar",
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="size-3.5" aria-hidden="true" />
                      <span>Calendar</span>
                    </span>
                  ),
                },
                {
                  value: "list",
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <List className="size-3.5" aria-hidden="true" />
                      <span>List</span>
                    </span>
                  ),
                },
              ]}
            />
          </div>

          {scheduleView === "calendar" ? (
            <TeamMonthlyCalendar team={team} />
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card className="overflow-hidden">
                <CardHeader className="pb-3">
                  <CardTitle>Upcoming schedule</CardTitle>
                  <CardDescription>
                    Next {upcomingGames.length} games
                  </CardDescription>
                </CardHeader>
                <Separator />
                <CardContent className="p-0">
                  {upcomingGames.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">
                      No upcoming regular season games scheduled.
                    </p>
                  ) : (
                    <div className="divide-y divide-border/70">
                      {upcomingGames.map((g) => (
                        <ScheduleGameRow
                          key={g.id}
                          game={g}
                          teamAbbrev={team.abbrev}
                        />
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="overflow-hidden">
                <CardHeader className="pb-3">
                  <CardTitle>Recent results</CardTitle>
                  <CardDescription>
                    Last {recentGames.length} completed games
                  </CardDescription>
                </CardHeader>
                <Separator />
                <CardContent className="p-0">
                  {recentGames.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">
                      No completed games recorded yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-border/70">
                      {recentGames.map((g) => (
                        <ScheduleGameRow
                          key={g.id}
                          game={g}
                          teamAbbrev={team.abbrev}
                        />
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="roster" className="space-y-5">
          {injuries.length > 0 && !isArchiveMode && (
            <InjuryReportCard
              title={`${team.commonName} Injury Report`}
              subtitle="Current NHL injury designations via ESPN"
              injuries={injuries}
              teamAbbrev={team.abbrev}
            />
          )}
          {isArchiveMode && archiveLoading ? (
            <Skeleton className="h-80 w-full rounded-xl" />
          ) : activeRoster ? (
            <>
              <RosterGroupCard
                title="Forwards"
                players={activeRoster.forwards ?? []}
                teamAbbrev={team.abbrev}
              />
              <RosterGroupCard
                title="Defensemen"
                players={activeRoster.defensemen ?? []}
                teamAbbrev={team.abbrev}
              />
              <RosterGroupCard
                title="Goalies"
                players={activeRoster.goalies ?? []}
                teamAbbrev={team.abbrev}
              />
            </>
          ) : (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Roster data isn&apos;t available for {team.fullName}.
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
