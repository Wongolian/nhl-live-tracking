"use client";
import { jersey } from "@/lib/jersey";

import Link from "next/link";
import { Crosshair, Gauge, MapPin, Route, ShieldCheck } from "lucide-react";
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
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { formatPct, formatSavePct } from "@/lib/formatters";
import type {
  EdgeLeagueHubPayload,
  EdgeTeamTop10Hub,
  EdgeTopPlayerRef,
  EdgeTopTeamRef,
} from "@/lib/nhl";
import { getTeamBarColor, getTeamLogoUrl } from "@/lib/teams";
import { setStoredUnitSystem, useUnitSystem } from "@/lib/units";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";

function playerIdFromRef(player: EdgeTopPlayerRef): number | null {
  if (typeof player.id === "number") return player.id;
  if (player.slug) {
    const m = player.slug.match(/(\d{5,9})$/);
    if (m) return Number(m[1]);
  }
  return null;
}

function playerFullName(player: EdgeTopPlayerRef): string {
  return `${player.firstName?.default ?? ""} ${player.lastName?.default ?? ""}`.trim();
}

interface NormalizedEdgeRow {
  player: EdgeTopPlayerRef;
  primaryValue: string;
  secondaryHint: string;
}

function EdgeLeaderboardCard({
  title,
  description,
  icon,
  rows,
  isDark,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  rows: NormalizedEdgeRow[];
  isDark: boolean;
}) {
  const top = rows[0];
  if (!top) return null;

  const topId = playerIdFromRef(top.player);
  const topAbbrev = top.player.team?.abbrev ?? "";
  const topColor = getTeamBarColor(topAbbrev, isDark, "#334155");
  const topLogo = topAbbrev
    ? getTeamLogoUrl(topAbbrev, isDark ? "dark" : "light")
    : undefined;

  const topContent = (
    <div
      style={
        isDark
          ? {
              backgroundImage: `linear-gradient(110deg, ${topColor}20 0%, transparent 70%)`,
            }
          : undefined
      }
      className="group flex items-center gap-3.5 border-y border-border px-4 py-3.5 transition-colors hover:bg-accent/50"
    >
      <Avatar
        className="size-16 shrink-0 border-2 ring-2 ring-background"
        style={{ borderColor: topColor }}
      >
        <AvatarImage
          src={top.player.headshot}
          alt={playerFullName(top.player)}
          className="object-cover"
        />
        <AvatarFallback>{topAbbrev}</AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <span className="text-primary">#1</span>
          {topAbbrev && (
            <TeamLogoBadge abbrev={topAbbrev} logoUrl={topLogo} size="xs" />
          )}
          <span>{topAbbrev}</span>
          {top.player.position && <span>• {top.player.position}</span>}
        </div>
        <div className="mt-0.5 truncate text-base font-bold tracking-tight text-foreground group-hover:text-primary">
          {playerFullName(top.player)}
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {top.secondaryHint}
        </div>
      </div>

      <span className="shrink-0 text-xl font-extrabold tabular-nums tracking-tight text-foreground">
        {top.primaryValue}
      </span>
    </div>
  );

  return (
    <Card className="overflow-hidden">
      <div className="h-1 w-full" style={{ backgroundColor: topColor }} />
      <CardHeader className="flex-row items-start justify-between gap-2 pb-3">
        <div>
          <CardTitle className="text-sm font-bold">{title}</CardTitle>
          <CardDescription className="mt-0.5">{description}</CardDescription>
        </div>
        <span className="text-muted-foreground">{icon}</span>
      </CardHeader>

      {topId ? <Link href={`/player/${topId}`}>{topContent}</Link> : topContent}

      <CardContent className="p-0">
        <div className="divide-y divide-border/60">
          {rows.slice(1, 10).map((row, idx) => {
            const pid = playerIdFromRef(row.player);
            const abbrev = row.player.team?.abbrev ?? "";
            const rowColor = getTeamBarColor(abbrev, isDark, "#334155");

            const inner = (
              <div className="group flex items-center gap-3 px-4 py-2.5 text-xs transition-colors hover:bg-accent/50">
                <span className="w-5 shrink-0 text-center font-semibold tabular-nums text-muted-foreground">
                  {idx + 2}
                </span>
                <Avatar className="size-10 shrink-0 border border-border/80">
                  <AvatarImage
                    src={row.player.headshot}
                    alt={playerFullName(row.player)}
                    className="object-cover"
                  />
                  <AvatarFallback>{abbrev}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                    {playerFullName(row.player)}
                  </div>
                  <div className="flex items-center gap-1.5 text-[0.6875rem] text-muted-foreground">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: rowColor }}
                    />
                    <span>{abbrev}</span>
                    <span>•</span>
                    <span className="truncate">{row.secondaryHint}</span>
                  </div>
                </div>
                <span className="shrink-0 font-bold tabular-nums text-foreground">
                  {row.primaryValue}
                </span>
              </div>
            );

            return pid ? (
              <Link key={`${pid}-${idx}`} href={`/player/${pid}`}>
                {inner}
              </Link>
            ) : (
              <div key={idx}>{inner}</div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

interface NormalizedTeamEdgeRow {
  team: EdgeTopTeamRef;
  primaryValue: string;
  secondaryHint: string;
}

function EdgeTeamLeaderboardCard({
  title,
  description,
  icon,
  rows,
  isDark,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  rows: NormalizedTeamEdgeRow[];
  isDark: boolean;
}) {
  const top = rows[0];
  if (!top) return null;

  const topAbbrev = top.team.abbrev;
  const topColor = getTeamBarColor(topAbbrev, isDark, "#334155");
  const topLogo = getTeamLogoUrl(topAbbrev, isDark ? "dark" : "light");

  return (
    <Card className="overflow-hidden">
      <div className="h-1 w-full" style={{ backgroundColor: topColor }} />
      <CardHeader className="flex-row items-start justify-between gap-2 pb-3">
        <div>
          <CardTitle className="text-sm font-bold">{title}</CardTitle>
          <CardDescription className="mt-0.5">{description}</CardDescription>
        </div>
        <span className="text-muted-foreground">{icon}</span>
      </CardHeader>

      <Link href={`/teams/${topAbbrev}`}>
        <div
          style={
            isDark
              ? {
                  backgroundImage: `linear-gradient(110deg, ${topColor}22 0%, transparent 70%)`,
                }
              : undefined
          }
          className="group flex items-center gap-3.5 border-y border-border px-4 py-3.5 transition-colors hover:bg-accent/50"
        >
          <TeamLogoBadge abbrev={topAbbrev} logoUrl={topLogo} size="md" />
          <div className="min-w-0 flex-1">
            <div className="text-[0.6875rem] font-semibold text-primary">
              #1 NHL • {topAbbrev}
            </div>
            <div className="truncate text-base font-bold tracking-tight text-foreground group-hover:text-primary">
              {top.team.commonName?.default ?? topAbbrev}
            </div>
            <div className="truncate text-xs text-muted-foreground">
              {top.secondaryHint}
            </div>
          </div>
          <span className="shrink-0 text-xl font-extrabold tabular-nums tracking-tight text-foreground">
            {top.primaryValue}
          </span>
        </div>
      </Link>

      <CardContent className="p-0">
        <div className="divide-y divide-border/60">
          {rows.slice(1, 10).map((row, idx) => {
            const abbrev = row.team.abbrev;
            const logo = getTeamLogoUrl(abbrev, isDark ? "dark" : "light");
            return (
              <Link key={`${abbrev}-${idx}`} href={`/teams/${abbrev}`}>
                <div className="group flex items-center gap-3 px-4 py-2.5 text-xs transition-colors hover:bg-accent/50">
                  <span className="w-5 shrink-0 text-center font-semibold tabular-nums text-muted-foreground">
                    {idx + 2}
                  </span>
                  <TeamLogoBadge abbrev={abbrev} logoUrl={logo} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                      {row.team.commonName?.default ?? abbrev}
                    </div>
                    <div className="truncate text-[0.6875rem] text-muted-foreground">
                      {row.secondaryHint}
                    </div>
                  </div>
                  <span className="shrink-0 font-bold tabular-nums text-foreground">
                    {row.primaryValue}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

export function EdgeHubClient({
  data,
  teamData,
}: {
  data: EdgeLeagueHubPayload;
  teamData?: EdgeTeamTop10Hub;
}) {
  const isDark = useIsDarkTheme();
  const unit = useUnitSystem();
  const isMetric = unit === "metric";

  const speedRows: NormalizedEdgeRow[] = data.speedTop10.map((item) => ({
    player: item.player,
    primaryValue: isMetric
      ? `${(item.maxSpeed?.metric ?? 0).toFixed(1)} km/h`
      : `${(item.maxSpeed?.imperial ?? 0).toFixed(2)} mph`,
    secondaryHint: `${item.burstsOver22 ?? 0} bursts 22+ • ${item.bursts20To22 ?? 0} bursts 20–22`,
  }));

  const shotRows: NormalizedEdgeRow[] = data.shotSpeedTop10.map((item) => ({
    player: item.player,
    primaryValue: isMetric
      ? `${(item.hardestShot?.metric ?? 0).toFixed(1)} km/h`
      : `${(item.hardestShot?.imperial ?? 0).toFixed(1)} mph`,
    secondaryHint: `${item.shotAttemptsOver100 ?? 0} shots 100+ • ${item.shotAttempts90To100 ?? 0} shots 90–100`,
  }));

  const distanceRows: NormalizedEdgeRow[] = data.distanceTop10.map((item) => ({
    player: item.player,
    primaryValue: isMetric
      ? `${(item.distanceTotal?.metric ?? 0).toFixed(1)} km`
      : `${(item.distanceTotal?.imperial ?? 0).toFixed(1)} mi`,
    secondaryHint: isMetric
      ? `${(item.distancePer60?.metric ?? 0).toFixed(1)} km/60 • Max ${(item.distanceMaxPerGame?.metric ?? 0).toFixed(1)} km`
      : `${(item.distancePer60?.imperial ?? 0).toFixed(1)} mi/60 • Max ${(item.distanceMaxPerGame?.imperial ?? 0).toFixed(1)} mi`,
  }));

  const zoneRows: NormalizedEdgeRow[] = data.zoneTimeTop10.map((item) => ({
    player: item.player,
    primaryValue: formatPct(item.offensiveZoneTime),
    secondaryHint: `NZ ${formatPct(item.neutralZoneTime)} • DZ ${formatPct(item.defensiveZoneTime)}`,
  }));

  const gl = data.goalieLeaders;
  const goalieSpotlights = [
    gl?.highDangerSavePctg && {
      title: "High-Danger Save %",
      value: formatSavePct(gl.highDangerSavePctg.savePctg),
      player: gl.highDangerSavePctg.player,
      badge: "High-Danger",
    },
    gl?.savePctg5v5 && {
      title: "5v5 Save %",
      value: formatSavePct(gl.savePctg5v5.savePctg),
      player: gl.savePctg5v5.player,
      badge: "Even Strength",
    },
    gl?.gamesAbove900 && {
      title: "Games Above .900 SV%",
      value: String(gl.gamesAbove900.games ?? 0),
      player: gl.gamesAbove900.player,
      badge: "Consistency",
    },
    gl?.highDangerSaves && {
      title: "High-Danger Saves",
      value: String(gl.highDangerSaves.saves ?? 0),
      player: gl.highDangerSaves.player,
      badge: "Volume",
    },
    gl?.highDangerGoalsAgainst && {
      title: "Fewest High-Danger GA",
      value: String(gl.highDangerGoalsAgainst.goalsAgainst ?? 0),
      player: gl.highDangerGoalsAgainst.player,
      badge: "Shutdown",
    },
  ].filter(Boolean) as {
    title: string;
    value: string;
    player: EdgeTopPlayerRef;
    badge: string;
  }[];

  const teamSpeedRows: NormalizedTeamEdgeRow[] = (
    teamData?.speedTop10 ?? []
  ).map((item) => ({
    team: item.team,
    primaryValue: isMetric
      ? `${(item.maxSkatingSpeed?.metric ?? 0).toFixed(1)} km/h`
      : `${(item.maxSkatingSpeed?.imperial ?? 0).toFixed(2)} mph`,
    secondaryHint: `${item.burstsOver22 ?? 0} bursts 22+ • ${item.bursts20To22 ?? 0} bursts 20–22`,
  }));

  const teamShotRows: NormalizedTeamEdgeRow[] = (
    teamData?.shotSpeedTop10 ?? []
  ).map((item) => ({
    team: item.team,
    primaryValue: isMetric
      ? `${(item.hardestShot?.metric ?? 0).toFixed(1)} km/h`
      : `${(item.hardestShot?.imperial ?? 0).toFixed(1)} mph`,
    secondaryHint: `${item.shotAttemptsOver100 ?? 0} shots 100+ • ${item.shotAttempts90To100 ?? 0} shots 90–100`,
  }));

  const teamDistanceRows: NormalizedTeamEdgeRow[] = (
    teamData?.distanceTop10 ?? []
  ).map((item) => ({
    team: item.team,
    primaryValue: isMetric
      ? `${(item.distanceTotal?.metric ?? 0).toFixed(0)} km`
      : `${(item.distanceTotal?.imperial ?? 0).toFixed(0)} mi`,
    secondaryHint: isMetric
      ? `${(item.distancePer60?.metric ?? 0).toFixed(1)} km/60`
      : `${(item.distancePer60?.imperial ?? 0).toFixed(1)} mi/60`,
  }));

  const teamZoneRows: NormalizedTeamEdgeRow[] = (
    teamData?.zoneTimeTop10 ?? []
  ).map((item) => ({
    team: item.team,
    primaryValue: formatPct(item.offensiveZoneTime),
    secondaryHint: `NZ ${formatPct(item.neutralZoneTime)} • DZ ${formatPct(item.defensiveZoneTime)}`,
  }));

  return (
    <div className="wrap studio edge-page">
      <div className="section-top">
        <h1>NHL EDGE</h1>
        <div
          role="group"
          aria-label="Measurement units"
          className="inline-flex w-fit items-center gap-1 rounded-lg border border-border bg-card p-0.5"
        >
          <Button
            type="button"
            size="xs"
            variant={!isMetric ? "default" : "ghost"}
            onClick={() => setStoredUnitSystem("imperial")}
          >
            Imperial (mph / mi)
          </Button>
          <Button
            type="button"
            size="xs"
            variant={isMetric ? "default" : "ghost"}
            onClick={() => setStoredUnitSystem("metric")}
          >
            Metric (km/h / km)
          </Button>
        </div>
      </div>

      <div className="leader-strip">
        {[
          ["Top speed", speedRows[0]],
          ["Hardest shot", shotRows[0]],
          ["Distance", distanceRows[0]] as const,
        ].map((pair) => {
          const [label, row] = pair as readonly [string, NormalizedEdgeRow];
          if (!row) return null;
          const id = playerIdFromRef(row.player);
          return (
            <Link
              style={jersey(row.player.team?.abbrev)}
              key={label}
              href={id ? "/player/" + id : "/leaders"}
            >
              <Avatar>
                <AvatarImage src={row.player.headshot} alt="" />
                <AvatarFallback>{row.player.team?.abbrev}</AvatarFallback>
              </Avatar>
              <b>{label}</b>
              <strong>{playerFullName(row.player)}</strong>
              <span>{row.primaryValue}</span>
            </Link>
          );
        })}
      </div>
      <Tabs syncKey="section" defaultValue="skaters" className="space-y-5">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="skaters">Skater Tracking</TabsTrigger>
          <TabsTrigger value="teams">Team Tracking</TabsTrigger>
          <TabsTrigger value="goalies">Goalie Tracking</TabsTrigger>
        </TabsList>

        <TabsContent value="teams">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <EdgeTeamLeaderboardCard
              title="Fastest Skating Clubs"
              description="Peak team skating speed recorded this season"
              icon={<Gauge className="size-4" />}
              rows={teamSpeedRows}
              isDark={isDark}
            />
            <EdgeTeamLeaderboardCard
              title="Hardest Shooting Clubs"
              description="Fastest puck velocity recorded by club"
              icon={<Crosshair className="size-4" />}
              rows={teamShotRows}
              isDark={isDark}
            />
            <EdgeTeamLeaderboardCard
              title="Offensive Zone Dominance"
              description="Clubs spending the highest share of time in the offensive zone"
              icon={<MapPin className="size-4" />}
              rows={teamZoneRows}
              isDark={isDark}
            />
            <EdgeTeamLeaderboardCard
              title="Total Skating Distance"
              description="Cumulative team ice distance covered this season"
              icon={<Route className="size-4" />}
              rows={teamDistanceRows}
              isDark={isDark}
            />
          </div>
        </TabsContent>

        <TabsContent value="skaters">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <EdgeLeaderboardCard
              title="Fastest Skaters"
              description="Peak skating burst speed recorded this season"
              icon={<Gauge className="size-4" />}
              rows={speedRows}
              isDark={isDark}
            />
            <EdgeLeaderboardCard
              title="Hardest Shots"
              description="Fastest puck velocity recorded on shot attempts"
              icon={<Crosshair className="size-4" />}
              rows={shotRows}
              isDark={isDark}
            />
            <EdgeLeaderboardCard
              title="Total Skating Distance"
              description="Cumulative ice distance covered this season"
              icon={<Route className="size-4" />}
              rows={distanceRows}
              isDark={isDark}
            />
            <EdgeLeaderboardCard
              title="Offensive Zone Dominance"
              description="Highest share of ice time spent in the offensive zone"
              icon={<MapPin className="size-4" />}
              rows={zoneRows}
              isDark={isDark}
            />
          </div>
        </TabsContent>

        <TabsContent value="goalies">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {goalieSpotlights.map((item) => {
              const pid = playerIdFromRef(item.player);
              const abbrev = item.player.team?.abbrev ?? "";
              const color = getTeamBarColor(abbrev, isDark, "#334155");
              const logo = abbrev
                ? getTeamLogoUrl(abbrev, isDark ? "dark" : "light")
                : undefined;

              const card = (
                <Card
                  style={
                    isDark
                      ? {
                          backgroundImage: `linear-gradient(115deg, ${color}20 0%, transparent 70%)`,
                        }
                      : undefined
                  }
                  className="group overflow-hidden transition-[translate,border-color,box-shadow] hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-md"
                >
                  <div
                    className="h-1 w-full"
                    style={{ backgroundColor: color }}
                  />
                  <CardHeader className="flex-row items-center justify-between gap-2 pb-2">
                    <CardTitle className="text-sm font-bold">
                      {item.title}
                    </CardTitle>
                    <Badge variant="secondary" className="text-[0.625rem]">
                      {item.badge}
                    </Badge>
                  </CardHeader>
                  <Separator />
                  <CardContent className="flex items-center gap-3.5 pt-4">
                    <Avatar
                      className="size-16 shrink-0 border-2 ring-2 ring-background"
                      style={{ borderColor: color }}
                    >
                      <AvatarImage
                        src={item.player.headshot}
                        alt={playerFullName(item.player)}
                        className="object-cover"
                      />
                      <AvatarFallback>{abbrev}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        {abbrev && (
                          <TeamLogoBadge
                            abbrev={abbrev}
                            logoUrl={logo}
                            size="xs"
                          />
                        )}
                        <span className="font-semibold">{abbrev}</span>
                        {item.player.sweaterNumber != null && (
                          <span>#{item.player.sweaterNumber}</span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-base font-bold text-foreground group-hover:text-primary">
                        {playerFullName(item.player)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-2xl font-extrabold tabular-nums text-foreground">
                      <ShieldCheck className="size-4 text-primary" />
                      {item.value}
                    </div>
                  </CardContent>
                </Card>
              );

              return pid ? (
                <Link key={item.title} href={`/player/${pid}`}>
                  {card}
                </Link>
              ) : (
                <div key={item.title}>{card}</div>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
