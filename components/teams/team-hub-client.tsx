"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowUp, Scale, Star } from "lucide-react";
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
import { LocalDateTime } from "@/components/ui/local-date-time";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { setStoredFavoriteTeam, useFavoriteTeam } from "@/lib/favorites";
import {
  calculateAge,
  formatGaa,
  formatHeightInches,
  formatPct,
  formatPlusMinus,
  formatSavePct,
  formatSecondsToToi,
} from "@/lib/formatters";
import {
  getFinalPeriodLabel,
  isGameFinished,
  isGameLive,
} from "@/lib/gameStatus";
import type {
  EdgeTeamDetail,
  NhlClubRosterResponse,
  NhlClubScheduleResponse,
  NhlClubSkaterStat,
  NhlClubStatsResponse,
  NhlRosterPlayer,
  NhlScheduleGame,
  NhlStandingsTeam,
} from "@/lib/nhl";
import { getTeamLogoUrl, type NhlTeam } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import { TeamEdgePanel } from "./team-edge-panel";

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
                      className="group inline-flex items-center gap-2.5 font-semibold text-foreground hover:text-primary"
                    >
                      <Avatar className="size-7 shrink-0">
                        <AvatarImage
                          src={p.headshot}
                          alt={name}
                          className="object-cover"
                        />
                        <AvatarFallback>{teamAbbrev}</AvatarFallback>
                      </Avatar>
                      <span className="truncate">{name}</span>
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
  isDark,
}: {
  game: NhlScheduleGame;
  teamAbbrev: string;
  isDark: boolean;
}) {
  const isHome = game.homeTeam.abbrev === teamAbbrev;
  const opponent = isHome ? game.awayTeam : game.homeTeam;
  const oppLogo =
    getTeamLogoUrl(opponent.abbrev, isDark ? "dark" : "light") || opponent.logo;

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

        <Badge variant="outline" className="w-8 justify-center px-1 text-[10px]">
          {isHome ? "vs" : "@"}
        </Badge>

        <div className="flex min-w-0 items-center gap-2">
          {oppLogo && (
            <Image
              src={oppLogo}
              alt={opponent.abbrev}
              width={20}
              height={20}
              unoptimized
              className="size-5 shrink-0 object-contain"
            />
          )}
          <span className="truncate font-semibold text-foreground group-hover:text-primary">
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
            <span className="hidden w-16 text-right text-[11px] text-muted-foreground sm:inline">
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
  clubStats,
  roster,
  schedule,
}: {
  team: NhlTeam;
  standing: NhlStandingsTeam | null;
  allStandings?: NhlStandingsTeam[];
  teamEdge?: EdgeTeamDetail | null;
  clubStats: NhlClubStatsResponse | null;
  roster: NhlClubRosterResponse | null;
  schedule: NhlClubScheduleResponse | null;
}) {
  const isDark = useIsDarkTheme();
  const favoriteTeam = useFavoriteTeam();
  const isFav = favoriteTeam === team.abbrev;

  const [sortKey, setSortKey] = useState<ClubSkaterSortKey>("points");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const logo = getTeamLogoUrl(team.abbrev, isDark ? "dark" : "light");

  const sortedSkaters = useMemo(() => {
    const list = clubStats?.skaters ?? [];
    const dir = sortDir === "asc" ? 1 : -1;
    return [...list].sort((a: NhlClubSkaterStat, b: NhlClubSkaterStat) => {
      const diff = Number(a[sortKey] ?? 0) - Number(b[sortKey] ?? 0);
      if (diff !== 0) return diff * dir;
      return (b.points ?? 0) - (a.points ?? 0);
    });
  }, [clubStats?.skaters, sortKey, sortDir]);

  const handleSort = (key: ClubSkaterSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const { upcomingGames, recentGames } = useMemo(() => {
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

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-3 sm:px-5 lg:px-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5">
          <Link href="/teams">
            <ArrowLeft className="size-3.5" />
            All teams
          </Link>
        </Button>
      </div>

      {/* Hero Team Banner */}
      <Card
        style={{
          backgroundImage: `linear-gradient(110deg, ${team.primaryColor}22 0%, transparent 65%)`,
        }}
        className="overflow-hidden"
      >
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-center gap-4">
            <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-background/90 p-2 shadow-xs sm:size-20">
              <Image
                src={logo}
                alt={team.fullName}
                width={64}
                height={64}
                unoptimized
                className="size-12 object-contain sm:size-15"
              />
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{team.division} Division</Badge>
                <span className="text-xs text-muted-foreground">
                  {team.conference} Conference
                </span>
              </div>
              <h1 className="truncate text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                {team.fullName}
              </h1>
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
            <div className="grid grid-cols-3 divide-x divide-y divide-border bg-muted/25 sm:grid-cols-6 sm:divide-y-0">
              {kpis.map((item) => (
                <div key={item.label} className="px-4 py-3 text-center">
                  <div className="text-[11px] font-medium text-muted-foreground">
                    {item.label}
                  </div>
                  <div className="mt-0.5 text-base font-bold tabular-nums text-foreground">
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      {/* Hub tabs */}
      <Tabs defaultValue="stats" className="space-y-5">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="stats">Season stats</TabsTrigger>
          <TabsTrigger value="edge">EDGE &amp; Pace</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
          <TabsTrigger value="roster">Roster</TabsTrigger>
        </TabsList>

        <TabsContent value="edge">
          <TeamEdgePanel
            team={team}
            standing={standing}
            teamEdge={teamEdge}
            scheduleGames={schedule?.games ?? []}
            allStandings={allStandings}
          />
        </TabsContent>

        <TabsContent value="stats" className="space-y-5">
          {sortedSkaters.length > 0 && (
            <Card className="overflow-hidden">
              <CardHeader className="px-4 pt-4 pb-2.5">
                <CardTitle>Skater stats</CardTitle>
                <CardDescription>
                  Click any column to sort • Click any player for profile
                </CardDescription>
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
                            className={cn(
                              "px-2 text-right",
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
                              className="inline-flex items-center gap-2 font-semibold text-foreground hover:text-primary"
                            >
                              <Avatar className="size-6 shrink-0">
                                <AvatarImage
                                  src={p.headshot}
                                  alt={name}
                                  className="object-cover"
                                />
                                <AvatarFallback>{team.abbrev}</AvatarFallback>
                              </Avatar>
                              <span className="max-w-[140px] truncate">
                                {name}
                              </span>
                            </Link>
                          </TableCell>
                          <TableCell className="text-center text-muted-foreground">
                            {p.positionCode ?? "—"}
                          </TableCell>
                          <TableCell className="px-2 text-right text-muted-foreground">
                            {p.gamesPlayed ?? 0}
                          </TableCell>
                          <TableCell className="px-2 text-right text-foreground">
                            {p.goals ?? 0}
                          </TableCell>
                          <TableCell className="px-2 text-right text-foreground">
                            {p.assists ?? 0}
                          </TableCell>
                          <TableCell className="px-2 text-right font-bold text-foreground">
                            {p.points ?? 0}
                          </TableCell>
                          <TableCell className="px-2 text-right text-muted-foreground">
                            {formatPlusMinus(p.plusMinus)}
                          </TableCell>
                          <TableCell className="px-2 text-right text-muted-foreground">
                            {p.powerPlayGoals ?? 0}
                          </TableCell>
                          <TableCell className="px-2 text-right text-muted-foreground">
                            {p.gameWinningGoals ?? 0}
                          </TableCell>
                          <TableCell className="px-2 text-right text-muted-foreground">
                            {p.shots ?? 0}
                          </TableCell>
                          <TableCell className="px-2 text-right text-muted-foreground">
                            {formatPct(p.shootingPctg)}
                          </TableCell>
                          <TableCell className="px-2 text-right text-muted-foreground">
                            {formatSecondsToToi(p.avgTimeOnIcePerGame)}
                          </TableCell>
                          <TableCell className="pl-2 pr-4 text-right text-muted-foreground">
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

          {clubStats?.goalies && clubStats.goalies.length > 0 && (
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
                    {clubStats.goalies.map((g) => {
                      const name = `${g.firstName?.default ?? ""} ${
                        g.lastName?.default ?? ""
                      }`.trim();
                      return (
                        <TableRow key={g.playerId}>
                          <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 pr-2 backdrop-blur-xs">
                            <Link
                              href={`/player/${g.playerId}`}
                              className="inline-flex items-center gap-2 font-semibold text-foreground hover:text-primary"
                            >
                              <Avatar className="size-6 shrink-0">
                                <AvatarImage
                                  src={g.headshot}
                                  alt={name}
                                  className="object-cover"
                                />
                                <AvatarFallback>{team.abbrev}</AvatarFallback>
                              </Avatar>
                              <span>{name}</span>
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
        </TabsContent>

        <TabsContent value="schedule">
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
                        isDark={isDark}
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
                        isDark={isDark}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="roster" className="space-y-5">
          {roster ? (
            <>
              <RosterGroupCard
                title="Forwards"
                players={roster.forwards ?? []}
                teamAbbrev={team.abbrev}
              />
              <RosterGroupCard
                title="Defensemen"
                players={roster.defensemen ?? []}
                teamAbbrev={team.abbrev}
              />
              <RosterGroupCard
                title="Goalies"
                players={roster.goalies ?? []}
                teamAbbrev={team.abbrev}
              />
            </>
          ) : (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Current roster data isn&apos;t available for {team.fullName}.
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
