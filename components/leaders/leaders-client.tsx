"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  formatGaa,
  formatPct,
  formatPlusMinus,
  formatSavePct,
  formatSecondsToToi,
} from "@/lib/formatters";
import type {
  NhlGoalieLeadersResponse,
  NhlLeaderEntry,
  NhlSkaterLeadersResponse,
} from "@/lib/nhl";
import { getTeamLogoUrl, getTeamPrimaryColor } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";

type ValueFormatter = (val: number) => string;

interface LeaderCategoryConfig {
  id: string;
  title: string;
  unitLabel: string;
  entries: NhlLeaderEntry[];
  formatValue: ValueFormatter;
}

function LeaderCategoryCard({
  category,
  isDark,
}: {
  category: LeaderCategoryConfig;
  isDark: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const top = category.entries[0];
  const rest = category.entries.slice(1, expanded ? 15 : 8);

  if (!top) return null;

  const topColor = getTeamPrimaryColor(top.teamAbbrev, "#334155");
  const topLogo = getTeamLogoUrl(top.teamAbbrev, isDark ? "dark" : "light");
  const topName =
    `${top.firstName?.default ?? ""} ${top.lastName?.default ?? ""}`.trim();

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
        <CardTitle>{category.title}</CardTitle>
        <Badge variant="secondary" className="text-[10px] uppercase">
          {category.unitLabel}
        </Badge>
      </CardHeader>

      {/* #1 Leader Spotlight */}
      <Link
        href={`/player/${top.id}`}
        style={{
          backgroundImage: `linear-gradient(110deg, ${topColor}1e 0%, transparent 68%)`,
        }}
        className="group flex items-center gap-3 border-y border-border px-4 py-3.5 transition-colors hover:bg-accent/50"
      >
        <Avatar className="size-13 shrink-0 ring-2 ring-background">
          <AvatarImage
            src={top.headshot}
            alt={topName}
            className="object-cover"
          />
          <AvatarFallback>{top.teamAbbrev}</AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
            <span className="text-primary">#1</span>
            {topLogo && (
              <Image
                src={topLogo}
                alt=""
                width={14}
                height={14}
                unoptimized
                className="size-3.5 object-contain"
              />
            )}
            <span>{top.teamAbbrev}</span>
            {top.position && (
              <>
                <span aria-hidden="true">•</span>
                <span>{top.position}</span>
              </>
            )}
            {top.sweaterNumber != null && <span>#{top.sweaterNumber}</span>}
          </div>
          <div className="truncate text-sm font-bold tracking-tight text-foreground group-hover:text-primary">
            {topName}
          </div>
        </div>

        <span className="shrink-0 text-2xl font-extrabold tabular-nums tracking-tight text-foreground">
          {category.formatValue(top.value)}
        </span>
      </Link>

      {/* Ranked list */}
      <CardContent className="p-0">
        <div className="divide-y divide-border/60">
          {rest.map((player, idx) => {
            const fullName = `${player.firstName?.default ?? ""} ${
              player.lastName?.default ?? ""
            }`.trim();
            const teamLogo = getTeamLogoUrl(
              player.teamAbbrev,
              isDark ? "dark" : "light"
            );

            return (
              <Link
                key={player.id}
                href={`/player/${player.id}`}
                className="group flex items-center gap-2.5 px-4 py-2 text-xs transition-colors hover:bg-accent/50"
              >
                <span className="w-5 shrink-0 text-center font-semibold tabular-nums text-muted-foreground">
                  {idx + 2}
                </span>

                <Avatar className="size-7 shrink-0">
                  <AvatarImage
                    src={player.headshot}
                    alt={fullName}
                    className="object-cover"
                  />
                  <AvatarFallback>{player.teamAbbrev}</AvatarFallback>
                </Avatar>

                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-foreground group-hover:text-primary">
                    {fullName}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    {teamLogo && (
                      <Image
                        src={teamLogo}
                        alt=""
                        width={12}
                        height={12}
                        unoptimized
                        className="size-3 object-contain"
                      />
                    )}
                    <span>{player.teamAbbrev}</span>
                    {player.position && (
                      <>
                        <span aria-hidden="true">•</span>
                        <span>{player.position}</span>
                      </>
                    )}
                  </div>
                </div>

                <span className="shrink-0 font-bold tabular-nums text-foreground">
                  {category.formatValue(player.value)}
                </span>
              </Link>
            );
          })}
        </div>

        {category.entries.length > 8 && (
          <>
            <Separator />
            <div className="p-2 text-center">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => setExpanded((prev) => !prev)}
                className="w-full text-muted-foreground"
              >
                {expanded
                  ? "Show top 8"
                  : `Show top ${Math.min(category.entries.length, 15)}`}
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function LeadersClient({
  skaters,
  goalies,
}: {
  skaters: NhlSkaterLeadersResponse;
  goalies: NhlGoalieLeadersResponse;
}) {
  const isDark = useIsDarkTheme();

  const rawSkaterCategories: LeaderCategoryConfig[] = [
    {
      id: "points",
      title: "Points",
      unitLabel: "PTS",
      entries: skaters.points ?? [],
      formatValue: (v) => String(v),
    },
    {
      id: "goals",
      title: "Goals",
      unitLabel: "G",
      entries: skaters.goals ?? [],
      formatValue: (v) => String(v),
    },
    {
      id: "assists",
      title: "Assists",
      unitLabel: "A",
      entries: skaters.assists ?? [],
      formatValue: (v) => String(v),
    },
    {
      id: "plusMinus",
      title: "Plus / Minus",
      unitLabel: "+/-",
      entries: skaters.plusMinus ?? [],
      formatValue: (v) => formatPlusMinus(v),
    },
    {
      id: "goalsPp",
      title: "Power Play Goals",
      unitLabel: "PPG",
      entries: skaters.goalsPp ?? [],
      formatValue: (v) => String(v),
    },
    {
      id: "goalsSh",
      title: "Shorthanded Goals",
      unitLabel: "SHG",
      entries: skaters.goalsSh ?? [],
      formatValue: (v) => String(v),
    },
    {
      id: "faceoffLeaders",
      title: "Faceoff Win %",
      unitLabel: "FO%",
      entries: skaters.faceoffLeaders ?? [],
      formatValue: (v) => formatPct(v, 1),
    },
    {
      id: "toi",
      title: "Time on Ice / GP",
      unitLabel: "TOI",
      entries: skaters.toi ?? [],
      formatValue: (v) => formatSecondsToToi(v),
    },
    {
      id: "penaltyMins",
      title: "Penalty Minutes",
      unitLabel: "PIM",
      entries: skaters.penaltyMins ?? [],
      formatValue: (v) => String(v),
    },
  ];
  const skaterCategories = rawSkaterCategories.filter(
    (c) => c.entries.length > 0
  );

  const rawGoalieCategories: LeaderCategoryConfig[] = [
    {
      id: "wins",
      title: "Wins",
      unitLabel: "W",
      entries: goalies.wins ?? [],
      formatValue: (v) => String(v),
    },
    {
      id: "savePctg",
      title: "Save Percentage",
      unitLabel: "SV%",
      entries: goalies.savePctg ?? [],
      formatValue: (v) => formatSavePct(v),
    },
    {
      id: "goalsAgainstAverage",
      title: "Goals Against Average",
      unitLabel: "GAA",
      entries: goalies.goalsAgainstAverage ?? [],
      formatValue: (v) => formatGaa(v),
    },
    {
      id: "shutouts",
      title: "Shutouts",
      unitLabel: "SO",
      entries: goalies.shutouts ?? [],
      formatValue: (v) => String(v),
    },
  ];
  const goalieCategories = rawGoalieCategories.filter(
    (c) => c.entries.length > 0
  );

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-3 sm:px-5 lg:px-6">
      <div className="space-y-1">
        <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          League Leaders
        </h1>
        <p className="text-xs text-muted-foreground">
          Current NHL regular season skater and goaltender statistical leaders •
          Click any player for their full profile
        </p>
      </div>

      <Tabs defaultValue="skaters" className="space-y-5">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="skaters">Skaters</TabsTrigger>
          <TabsTrigger value="goalies">Goalies</TabsTrigger>
        </TabsList>

        <TabsContent value="skaters">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {skaterCategories.map((cat) => (
              <LeaderCategoryCard key={cat.id} category={cat} isDark={isDark} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="goalies">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {goalieCategories.map((cat) => (
              <LeaderCategoryCard key={cat.id} category={cat} isDark={isDark} />
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
