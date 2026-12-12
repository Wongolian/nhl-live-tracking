"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  AlertCircle,
  ArrowUpDown,
  CheckCircle2,
  Download,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  Settings2,
  SlidersHorizontal,
  Swords,
  Trophy,
  Unlink,
  Users,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  formatEspnStatValue,
  type EspnFantasyLeagueData,
  type EspnFantasyRosterPlayer,
  type EspnFantasyTeam,
  type EspnStatMeta,
  type EspnStatSplitKey,
} from "@/lib/espn/fantasy";
import { getDefaultEspnSeasonYear } from "@/lib/schedule-strength";
import { getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import {
  addWatchedPlayer,
  setLeagueScoringProfile,
  setWatchlistCategories,
  type WatchedPlayer,
} from "@/lib/watchlist";

interface EspnFantasyConfig {
  leagueId: string;
  seasonId: string;
  selectedTeamId: number | null;
  isPrivate: boolean;
  swid: string;
  espnS2: string;
}

const STORAGE_KEY = "nhl-live-espn-fantasy-config";

const DEFAULT_CONFIG: EspnFantasyConfig = {
  leagueId: "",
  seasonId: String(getDefaultEspnSeasonYear()),
  selectedTeamId: null,
  isPrivate: false,
  swid: "",
  espnS2: "",
};

const STAT_SPLIT_OPTIONS: { key: EspnStatSplitKey; label: string }[] = [
  { key: "season", label: "Season" },
  { key: "last7", label: "Last 7" },
  { key: "last15", label: "Last 15" },
  { key: "last30", label: "Last 30" },
  { key: "projected", label: "Projections" },
];

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

function readStoredConfig(): EspnFantasyConfig {
  if (typeof window === "undefined") return DEFAULT_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<EspnFantasyConfig>;
    return {
      leagueId: parsed.leagueId ?? "",
      seasonId: parsed.seasonId ?? "2027",
      selectedTeamId:
        typeof parsed.selectedTeamId === "number"
          ? parsed.selectedTeamId
          : null,
      isPrivate: Boolean(parsed.isPrivate),
      swid: parsed.swid ?? "",
      espnS2: parsed.espnS2 ?? "",
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function saveStoredConfig(cfg: EspnFantasyConfig) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }
}

function TeamAvatar({
  logo,
  abbrev,
  name,
  size = "sm",
}: {
  logo: string | null;
  abbrev: string;
  name: string;
  size?: "sm" | "lg";
}) {
  const dim = size === "lg" ? "size-11" : "size-6";
  return (
    <Avatar className={cn(dim, "shrink-0 border border-border/60 bg-muted")}>
      {logo && (
        <AvatarImage src={logo} alt={name} className="object-cover" />
      )}
      <AvatarFallback
        className={cn(
          "font-bold text-foreground",
          size === "lg" ? "text-xs" : "text-[0.5625rem]"
        )}
      >
        {abbrev.slice(0, 3)}
      </AvatarFallback>
    </Avatar>
  );
}

/* -------------------------------------------------------------------------- */
/* ESPN-Style Grouped Standings Table (SKATERS | GOALIES | TOTAL)             */
/* -------------------------------------------------------------------------- */

function EspnSeasonPointsStandings({
  league,
  selectedTeamId,
  onSelectTeam,
}: {
  league: EspnFantasyLeagueData;
  selectedTeamId: number;
  onSelectTeam: (id: number) => void;
}) {
  const [displayMode, setDisplayMode] = useState<"points" | "raw">("points");
  const [sortBy, setSortBy] = useState<string>("TOT");

  const skaterCats = useMemo(
    () =>
      league.scoringCategories.filter(
        (c) =>
          !c.isGoalie &&
          league.teams.some(
            (t) =>
              t.pointsByStat[c.id] != null || t.valuesByStat[c.id] != null
          )
      ),
    [league]
  );

  const goalieCats = useMemo(
    () =>
      league.scoringCategories.filter(
        (c) =>
          c.isGoalie &&
          league.teams.some(
            (t) =>
              t.pointsByStat[c.id] != null || t.valuesByStat[c.id] != null
          )
      ),
    [league]
  );

  const getCellVal = useCallback(
    (team: EspnFantasyTeam, statId: string): number | null => {
      if (displayMode === "points" && team.pointsByStat[statId] != null) {
        return team.pointsByStat[statId];
      }
      if (team.valuesByStat[statId] != null) {
        return team.valuesByStat[statId];
      }
      return null;
    },
    [displayMode]
  );

  const sortedTeams = useMemo(() => {
    const copy = [...league.teams];
    copy.sort((a, b) => {
      if (sortBy === "TOT") return b.totalPoints - a.totalPoints;
      if (sortBy === "CHG") {
        return (b.pointsDelta ?? -9999) - (a.pointsDelta ?? -9999);
      }
      const va = getCellVal(a, sortBy) ?? -99999;
      const vb = getCellVal(b, sortBy) ?? -99999;
      return vb - va;
    });
    return copy;
  }, [league.teams, sortBy, getCellVal]);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-col gap-3 border-b border-border/60 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-bold tracking-tight">
            {league.leagueFormat === "ROTO"
              ? "Rotisserie Standings"
              : "Season Points Standings"}
          </CardTitle>
          <CardDescription className="text-xs">
            {league.name} • Click any team to view their roster, or click a
            column header to sort.
          </CardDescription>
        </div>

        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={displayMode}
          onValueChange={(val) => {
            if (val === "points" || val === "raw") setDisplayMode(val);
          }}
          className="self-start sm:self-auto"
        >
          <ToggleGroupItem value="points" className="h-7 px-2.5 text-xs font-semibold">
            Fantasy Points
          </ToggleGroupItem>
          <ToggleGroupItem value="raw" className="h-7 px-2.5 text-xs font-semibold">
            Raw Stats
          </ToggleGroupItem>
        </ToggleGroup>
      </CardHeader>

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              {/* Grouped Super-Header Row (SKATERS | GOALIES | TOTAL) */}
              <TableRow className="border-b border-border/60 bg-muted/30 hover:bg-muted/30">
                <TableHead colSpan={2} className="h-7 pl-4 text-[0.625rem]" />
                {skaterCats.length > 0 && (
                  <TableHead
                    colSpan={skaterCats.length}
                    className="h-7 border-l border-border/60 text-center text-[0.625rem] font-bold uppercase tracking-wider text-muted-foreground"
                  >
                    Skaters
                  </TableHead>
                )}
                {goalieCats.length > 0 && (
                  <TableHead
                    colSpan={goalieCats.length}
                    className="h-7 border-l border-border/60 text-center text-[0.625rem] font-bold uppercase tracking-wider text-muted-foreground"
                  >
                    Goalies
                  </TableHead>
                )}
                <TableHead
                  colSpan={2}
                  className="h-7 border-l border-border/60 pr-4 text-center text-[0.625rem] font-bold uppercase tracking-wider text-muted-foreground"
                >
                  Total
                </TableHead>
              </TableRow>

              {/* Column Header Row */}
              <TableRow className="bg-muted/15">
                <TableHead className="w-10 pl-4 text-[0.6875rem] font-semibold">
                  RK
                </TableHead>
                <TableHead className="min-w-45 text-[0.6875rem] font-semibold">
                  TEAM
                </TableHead>
                {skaterCats.map((c, idx) => (
                  <TableHead
                    key={c.id}
                    className={cn(
                      "px-2 text-right text-[0.6875rem] font-semibold",
                      idx === 0 && "border-l border-border/60"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSortBy(c.id)}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-0.5 hover:text-foreground",
                        sortBy === c.id && "text-primary underline"
                      )}
                    >
                      {c.abbrev}
                    </button>
                  </TableHead>
                ))}
                {goalieCats.map((c, idx) => (
                  <TableHead
                    key={c.id}
                    className={cn(
                      "px-2 text-right text-[0.6875rem] font-semibold",
                      idx === 0 && "border-l border-border/60"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSortBy(c.id)}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-0.5 hover:text-foreground",
                        sortBy === c.id && "text-primary underline"
                      )}
                    >
                      {c.abbrev}
                    </button>
                  </TableHead>
                ))}
                <TableHead className="border-l border-border/60 px-2.5 text-right text-[0.6875rem] font-bold">
                  <button
                    type="button"
                    onClick={() => setSortBy("TOT")}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-0.5",
                      sortBy === "TOT" ? "text-primary" : "text-foreground"
                    )}
                  >
                    TOT
                    <ArrowUpDown className="size-2.5 opacity-60" />
                  </button>
                </TableHead>
                <TableHead className="px-2.5 pr-4 text-right text-[0.6875rem] font-semibold">
                  <button
                    type="button"
                    onClick={() => setSortBy("CHG")}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-0.5 hover:text-foreground",
                      sortBy === "CHG" && "text-primary"
                    )}
                  >
                    CHG
                  </button>
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {sortedTeams.map((t) => {
                const isSelected = t.id === selectedTeamId;
                return (
                  <TableRow
                    key={t.id}
                    onClick={() => onSelectTeam(t.id)}
                    className={cn(
                      "cursor-pointer transition-colors",
                      isSelected
                        ? "bg-primary/10 hover:bg-primary/15"
                        : "hover:bg-muted/40"
                    )}
                  >
                    <TableCell className="pl-4 text-xs font-bold tabular-nums text-muted-foreground">
                      {t.rank}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <TeamAvatar
                          logo={t.logo}
                          abbrev={t.abbrev}
                          name={t.name}
                        />
                        <span
                          className={cn(
                            "truncate text-xs",
                            isSelected
                              ? "font-bold text-primary"
                              : "font-medium text-foreground"
                          )}
                        >
                          {t.name}
                        </span>
                      </div>
                    </TableCell>

                    {skaterCats.map((c, idx) => {
                      const val = getCellVal(t, c.id);
                      return (
                        <TableCell
                          key={c.id}
                          className={cn(
                            "px-2 text-right text-xs tabular-nums",
                            idx === 0 && "border-l border-border/50",
                            isSelected
                              ? "font-semibold text-foreground"
                              : "text-muted-foreground"
                          )}
                        >
                          {val != null
                            ? formatEspnStatValue(
                                val,
                                displayMode === "points" ? 1 : (c.decimals ?? 0)
                              )
                            : "—"}
                        </TableCell>
                      );
                    })}

                    {goalieCats.map((c, idx) => {
                      const val = getCellVal(t, c.id);
                      return (
                        <TableCell
                          key={c.id}
                          className={cn(
                            "px-2 text-right text-xs tabular-nums",
                            idx === 0 && "border-l border-border/50",
                            isSelected
                              ? "font-semibold text-foreground"
                              : "text-muted-foreground"
                          )}
                        >
                          {val != null
                            ? formatEspnStatValue(
                                val,
                                displayMode === "points" ? 1 : (c.decimals ?? 0)
                              )
                            : "—"}
                        </TableCell>
                      );
                    })}

                    <TableCell className="border-l border-border/50 px-2.5 text-right text-xs font-bold tabular-nums text-foreground">
                      {formatEspnStatValue(t.totalPoints, 1)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "px-2.5 pr-4 text-right text-xs font-semibold tabular-nums",
                        t.pointsDelta == null || t.pointsDelta === 0
                          ? "text-muted-foreground"
                          : t.pointsDelta > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                      )}
                    >
                      {t.pointsDelta == null
                        ? t.pointsBack === 0
                          ? "—"
                          : `-${formatEspnStatValue(t.pointsBack, 1)}`
                        : `${t.pointsDelta > 0 ? "+" : ""}${formatEspnStatValue(t.pointsDelta, 1)}`}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* ESPN-Style My Roster (Team Hero + Neighbors + Separate Skaters & Goalies)  */
/* -------------------------------------------------------------------------- */

function EspnRosterSectionTable({
  sectionTitle,
  periodLabel,
  players,
  statCols,
  isDark,
  showFantasyPoints,
  isGoalieTable,
}: {
  sectionTitle: string;
  periodLabel: string;
  players: EspnFantasyRosterPlayer[];
  statCols: EspnStatMeta[];
  isDark: boolean;
  showFantasyPoints: boolean;
  isGoalieTable: boolean;
}) {
  const activePlayers = players.filter((p) => p.slotGroup === "active");
  const reservePlayers = players.filter((p) => p.slotGroup !== "active");

  // Compute Active Starters totals row
  const totalsByStat: Record<string, number> = {};
  let totalFpts = 0;
  let hasFpts = false;
  for (const p of activePlayers) {
    const split = p.statSplits[periodLabel as EspnStatSplitKey] ?? p.statSplits.season;
    for (const c of statCols) {
      const val = split.stats[c.id];
      if (typeof val === "number") {
        totalsByStat[c.id] = (totalsByStat[c.id] ?? 0) + val;
      }
    }
    if (split.fantasyPoints != null) {
      totalFpts += split.fantasyPoints;
      hasFpts = true;
    }
  }

  const periodTitle =
    STAT_SPLIT_OPTIONS.find((o) => o.key === periodLabel)?.label ?? "Season";

  const renderPlayerRow = (p: EspnFantasyRosterPlayer) => {
    const split =
      p.statSplits[periodLabel as EspnStatSplitKey] ?? p.statSplits.season;
    const logo = p.nhlTeamAbbrev
      ? getTeamLogoUrl(p.nhlTeamAbbrev, isDark ? "dark" : "light")
      : null;

    return (
      <TableRow
        key={`${p.espnId}-${p.lineupSlot}`}
        className={cn(p.slotGroup !== "active" && "bg-muted/10")}
      >
        <TableCell className="w-14 pl-4">
          <Badge
            variant={
              p.slotGroup === "active"
                ? "secondary"
                : p.slotGroup === "ir"
                  ? "destructive"
                  : "outline"
            }
            className="h-5 min-w-10 justify-center px-1.5 text-[0.625rem] font-bold"
          >
            {p.lineupSlot}
          </Badge>
        </TableCell>
        <TableCell className="min-w-48.75">
          <div className="flex items-center gap-2.5">
            <Avatar className="size-8 shrink-0 border border-border/60 bg-muted">
              {p.headshotUrl && (
                <AvatarImage
                  src={p.headshotUrl}
                  alt={p.fullName}
                  className="object-cover"
                />
              )}
              <AvatarFallback className="text-[0.625rem] font-bold">
                {p.nhlTeamAbbrev ?? p.position}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-semibold text-foreground">
                  {p.fullName}
                </span>
                {p.injuryStatus && (
                  <Badge
                    variant="outline"
                    className="h-4 border-destructive/40 bg-destructive/10 px-1 text-[0.5625rem] font-bold text-destructive"
                  >
                    {p.injuryStatus}
                  </Badge>
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[0.6875rem] text-muted-foreground">
                {logo && p.nhlTeamAbbrev && (
                  <Image
                    src={logo}
                    alt={p.nhlTeamAbbrev}
                    width={14}
                    height={14}
                    className="size-3.5 shrink-0 object-contain"
                  />
                )}
                <span className="font-medium">{p.nhlTeamAbbrev ?? "FA"}</span>
                <span>•</span>
                <span>{p.position}</span>
              </div>
            </div>
          </div>
        </TableCell>

        {statCols.map((c, idx) => {
          const val = split.stats[c.id];
          return (
            <TableCell
              key={c.id}
              className={cn(
                "px-2 text-right text-xs tabular-nums",
                idx === 0 && "border-l border-border/50",
                c.id === "13" || c.id === "1"
                  ? "font-semibold text-foreground"
                  : "text-muted-foreground"
              )}
            >
              {val != null
                ? formatEspnStatValue(val, c.decimals ?? 0)
                : "—"}
            </TableCell>
          );
        })}

        <TableCell className="border-l border-border/50 px-2.5 text-right text-xs tabular-nums text-muted-foreground">
          {p.percentOwned != null ? `${p.percentOwned.toFixed(1)}%` : "—"}
        </TableCell>

        {showFantasyPoints && (
          <TableCell className="border-l border-border/50 px-2.5 pr-4 text-right text-xs font-bold tabular-nums text-primary">
            {split.fantasyPoints != null
              ? formatEspnStatValue(split.fantasyPoints, 1)
              : "—"}
          </TableCell>
        )}
      </TableRow>
    );
  };

  if (players.length === 0) return null;

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              {/* Grouped Super-Header */}
              <TableRow className="border-b border-border/60 bg-muted/30 hover:bg-muted/30">
                <TableHead
                  colSpan={2}
                  className="h-7 pl-4 text-[0.625rem] font-bold uppercase tracking-wider text-foreground"
                >
                  {sectionTitle}
                </TableHead>
                <TableHead
                  colSpan={statCols.length}
                  className="h-7 border-l border-border/60 text-center text-[0.625rem] font-bold uppercase tracking-wider text-muted-foreground"
                >
                  {periodTitle} {isGoalieTable ? "Goalies" : "Skaters"}
                </TableHead>
                <TableHead className="h-7 border-l border-border/60 text-center text-[0.625rem] font-bold uppercase tracking-wider text-muted-foreground">
                  Research
                </TableHead>
                {showFantasyPoints && (
                  <TableHead className="h-7 border-l border-border/60 pr-4 text-center text-[0.625rem] font-bold uppercase tracking-wider text-muted-foreground">
                    Total
                  </TableHead>
                )}
              </TableRow>

              {/* Column Header */}
              <TableRow className="bg-muted/15">
                <TableHead className="w-14 pl-4 text-[0.6875rem] font-semibold">
                  SLOT
                </TableHead>
                <TableHead className="text-[0.6875rem] font-semibold">
                  PLAYER
                </TableHead>
                {statCols.map((c, idx) => (
                  <TableHead
                    key={c.id}
                    className={cn(
                      "px-2 text-right text-[0.6875rem] font-semibold",
                      idx === 0 && "border-l border-border/60"
                    )}
                  >
                    {c.abbrev}
                  </TableHead>
                ))}
                <TableHead className="border-l border-border/60 px-2.5 text-right text-[0.6875rem] font-semibold">
                  %ROST
                </TableHead>
                {showFantasyPoints && (
                  <TableHead className="border-l border-border/60 px-2.5 pr-4 text-right text-[0.6875rem] font-bold text-primary">
                    FPTS
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>

            <TableBody>
              {activePlayers.map(renderPlayerRow)}

              {/* Active Starters TOTALS divider row (just like ESPN) */}
              {activePlayers.length > 0 && (
                <TableRow className="border-y border-border bg-muted/45 font-bold hover:bg-muted/45">
                  <TableCell colSpan={2} className="pl-4 text-right text-[0.6875rem] uppercase tracking-wider text-muted-foreground">
                    Active Totals
                  </TableCell>
                  {statCols.map((c, idx) => {
                    const isRateStat = c.id === "10" || c.id === "11";
                    const val = totalsByStat[c.id];
                    return (
                      <TableCell
                        key={c.id}
                        className={cn(
                          "px-2 text-right text-xs font-bold tabular-nums text-foreground",
                          idx === 0 && "border-l border-border/60"
                        )}
                      >
                        {isRateStat || val == null
                          ? "—"
                          : formatEspnStatValue(val, c.decimals ?? 0)}
                      </TableCell>
                    );
                  })}
                  <TableCell className="border-l border-border/60" />
                  {showFantasyPoints && (
                    <TableCell className="border-l border-border/60 px-2.5 pr-4 text-right text-xs font-bold tabular-nums text-primary">
                      {hasFpts ? formatEspnStatValue(totalFpts, 1) : "—"}
                    </TableCell>
                  )}
                </TableRow>
              )}

              {reservePlayers.map(renderPlayerRow)}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Main ESPN League Hub                                                       */
/* -------------------------------------------------------------------------- */

export function EspnLeagueHub() {
  const isDark = useIsDarkTheme();
  const [config, setConfig] = useState<EspnFantasyConfig>(DEFAULT_CONFIG);
  const [league, setLeague] = useState<EspnFantasyLeagueData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(true);
  const [importingRoster, setImportingRoster] = useState(false);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [statSplit, setStatSplit] = useState<EspnStatSplitKey>("season");

  const fetchLeague = useCallback(async (cfg: EspnFantasyConfig) => {
    if (!cfg.leagueId.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/fantasy/espn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leagueId: cfg.leagueId.trim(),
          seasonId: cfg.seasonId.trim() || "2027",
          espnS2: cfg.isPrivate ? cfg.espnS2.trim() : undefined,
          swid: cfg.isPrivate ? cfg.swid.trim() : undefined,
        }),
      });
      const json = (await res.json()) as EspnFantasyLeagueData & {
        error?: string;
        requiresAuth?: boolean;
      };
      if (!res.ok) {
        if (json.requiresAuth) {
          setConfig((prev) => ({ ...prev, isPrivate: true }));
          setShowSettings(true);
        }
        throw new Error(
          json.error || `Failed to load league (HTTP ${res.status}).`
        );
      }

      setLeague(json);
      setShowSettings(false);

      // Automatically sync the league's scoring weights into the shared store
      // so the "My Roster & Watchlist" tab computes real-time tonight FPTS.
      if (json.scoringWeights && Object.keys(json.scoringWeights).length > 0) {
        setLeagueScoringProfile({
          leagueName: json.name,
          weights: json.scoringWeights,
        });
      }

      const validTeamId =
        cfg.selectedTeamId &&
        json.teams.some((t) => t.id === cfg.selectedTeamId)
          ? cfg.selectedTeamId
          : (json.teams[0]?.id ?? null);
      const updatedCfg = { ...cfg, selectedTeamId: validTeamId };
      setConfig(updatedCfg);
      saveStoredConfig(updatedCfg);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to ESPN Fantasy."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-load saved league on mount (async to avoid hydration mismatch & cascading renders)
  useEffect(() => {
    let active = true;
    const stored = readStoredConfig();
    void Promise.resolve().then(() => {
      if (!active) return;
      setConfig(stored);
      if (stored.leagueId) {
        void fetchLeague(stored);
      }
    });
    return () => {
      active = false;
    };
  }, [fetchLeague]);

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    saveStoredConfig(config);
    void fetchLeague(config);
  };

  const handleDisconnect = () => {
    setLeague(null);
    setError(null);
    setActionBanner(null);
    setShowSettings(true);
    setLeagueScoringProfile(null);
    const cleared = { ...DEFAULT_CONFIG, seasonId: config.seasonId };
    setConfig(cleared);
    saveStoredConfig(cleared);
  };

  const handleSelectTeam = (teamId: number) => {
    const next = { ...config, selectedTeamId: teamId };
    setConfig(next);
    saveStoredConfig(next);
  };

  const selectedTeam = useMemo(() => {
    if (!league) return null;
    return (
      league.teams.find((t) => t.id === config.selectedTeamId) ??
      league.teams[0] ??
      null
    );
  }, [league, config.selectedTeamId]);

  const teamById = useMemo(() => {
    const map = new Map<number, EspnFantasyTeam>();
    for (const t of league?.teams ?? []) map.set(t.id, t);
    return map;
  }, [league]);

  const standingNeighbors = useMemo(() => {
    if (!league || !selectedTeam) return [];
    const idx = league.teams.findIndex((t) => t.id === selectedTeam.id);
    if (idx === -1) return [];
    const start = Math.max(0, Math.min(idx - 1, league.teams.length - 3));
    return league.teams.slice(start, start + 3);
  }, [league, selectedTeam]);

  const myMatchup = useMemo(() => {
    if (!league || !selectedTeam) return null;
    return (
      league.currentMatchups.find(
        (m) =>
          m.homeTeamId === selectedTeam.id || m.awayTeamId === selectedTeam.id
      ) ?? null
    );
  }, [league, selectedTeam]);

  const rosterSkaterCols = useMemo<EspnStatMeta[]>(() => {
    const gpCol: EspnStatMeta = { id: "34", abbrev: "GP", label: "Games Played" };
    const fromLeague = (league?.scoringCategories ?? []).filter(
      (c) => !c.isGoalie && c.id !== "34"
    );
    if (fromLeague.length > 0) return [gpCol, ...fromLeague];
    return [
      gpCol,
      { id: "13", abbrev: "G", label: "Goals" },
      { id: "14", abbrev: "A", label: "Assists" },
      { id: "38", abbrev: "PPP", label: "Power Play Points" },
      { id: "29", abbrev: "SOG", label: "Shots" },
      { id: "31", abbrev: "HIT", label: "Hits" },
      { id: "32", abbrev: "BLK", label: "Blocks" },
    ];
  }, [league?.scoringCategories]);

  const rosterGoalieCols = useMemo<EspnStatMeta[]>(() => {
    const gsCol: EspnStatMeta = {
      id: "0",
      abbrev: "GS",
      label: "Games Started",
      isGoalie: true,
    };
    const fromLeague = (league?.scoringCategories ?? []).filter(
      (c) => c.isGoalie && c.id !== "0"
    );
    if (fromLeague.length > 0) return [gsCol, ...fromLeague];
    return [
      gsCol,
      { id: "1", abbrev: "W", label: "Wins", isGoalie: true },
      { id: "2", abbrev: "L", label: "Losses", isGoalie: true },
      { id: "4", abbrev: "GA", label: "Goals Against", isGoalie: true },
      { id: "6", abbrev: "SV", label: "Saves", isGoalie: true },
      { id: "7", abbrev: "SO", label: "Shutouts", isGoalie: true },
      { id: "9", abbrev: "OTL", label: "OT Losses", isGoalie: true },
    ];
  }, [league?.scoringCategories]);

  const handleImportRoster = async () => {
    if (!selectedTeam) return;
    setImportingRoster(true);
    setActionBanner(null);
    try {
      const candidates = selectedTeam.roster
        .filter((p) => p.slotGroup !== "ir")
        .slice(0, 24)
        .map((p) => ({
          fullName: p.fullName,
          nhlTeamAbbrev: p.nhlTeamAbbrev,
          position: p.position,
        }));

      const res = await fetch("/api/fantasy/espn/resolve-roster", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ players: candidates }),
      });
      const json = (await res.json()) as {
        resolved?: WatchedPlayer[];
      };
      const resolved = json.resolved ?? [];
      for (const player of resolved) {
        addWatchedPlayer(player);
      }
      if (league && league.watchlistCategories.length > 0) {
        setWatchlistCategories(league.watchlistCategories);
      }
      setActionBanner(
        `Imported ${resolved.length} player${resolved.length === 1 ? "" : "s"} & synced ${league?.name ?? "league"} scoring weights to My Roster & Watchlist.`
      );
    } catch {
      setActionBanner("Could not resolve NHL player IDs right now.");
    } finally {
      setImportingRoster(false);
    }
  };

  const handleSyncCategories = () => {
    if (!league || league.watchlistCategories.length === 0) return;
    setWatchlistCategories(league.watchlistCategories);
    if (Object.keys(league.scoringWeights).length > 0) {
      setLeagueScoringProfile({
        leagueName: league.name,
        weights: league.scoringWeights,
      });
    }
    setActionBanner(
      `Synced ${league.watchlistCategories.length} categories & point weights to My Roster & Watchlist.`
    );
  };

  return (
    <div className="space-y-5">
      {/* Connection Form (shown initially or when Settings toggled) */}
      {(!league || showSettings) && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Link2 className="size-4 text-primary" />
                Connect ESPN Fantasy Hockey League
              </CardTitle>
              {league && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setShowSettings(false)}
                >
                  Close Settings
                </Button>
              )}
            </div>
            <CardDescription>
              Connect any public ESPN Fantasy Hockey league with your League ID,
              or supply your browser&apos;s `SWID` &amp; `espn_s2` cookies for a
              private league. Credentials stay only in your browser.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleConnect} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="espn-league-id"
                    className="text-xs font-medium text-foreground"
                  >
                    ESPN League ID
                  </label>
                  <Input
                    id="espn-league-id"
                    inputMode="numeric"
                    required
                    placeholder="e.g. 123456789"
                    value={config.leagueId}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        leagueId: e.target.value.replace(/[^0-9]/g, ""),
                      }))
                    }
                    className="h-9 text-sm tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="espn-season-id"
                    className="text-xs font-medium text-foreground"
                  >
                    Season Year (ending year)
                  </label>
                  <Input
                    id="espn-season-id"
                    inputMode="numeric"
                    required
                    placeholder="2027"
                    value={config.seasonId}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        seasonId: e.target.value.replace(/[^0-9]/g, ""),
                      }))
                    }
                    className="h-9 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-start justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold text-foreground">
                    <Lock className="size-3.5 text-muted-foreground" />
                    Private ESPN league (use SWID &amp; espn_s2 cookies)
                  </div>
                  <p className="text-muted-foreground">
                    Find both values in DevTools → Application → Cookies →
                    `espn.com` while signed into your league.
                  </p>
                </div>
                <Switch
                  aria-label="Private ESPN league"
                  checked={config.isPrivate}
                  onCheckedChange={(checked) =>
                    setConfig((c) => ({ ...c, isPrivate: checked }))
                  }
                />
              </div>

              {config.isPrivate && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="espn-swid"
                      className="text-xs font-medium text-foreground"
                    >
                      SWID Cookie
                    </label>
                    <Input
                      id="espn-swid"
                      type="password"
                      placeholder="{XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX}"
                      value={config.swid}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, swid: e.target.value }))
                      }
                      className="h-9 font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="espn-s2"
                      className="text-xs font-medium text-foreground"
                    >
                      espn_s2 Cookie
                    </label>
                    <Input
                      id="espn-s2"
                      type="password"
                      placeholder="Paste espn_s2 cookie value..."
                      value={config.espnS2}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, espnS2: e.target.value }))
                      }
                      className="h-9 font-mono text-xs"
                    />
                  </div>
                </div>
              )}

              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="size-4" />
                  <AlertTitle>Could not connect</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={loading || !config.leagueId.trim()}
                  className="gap-1.5"
                >
                  {loading && <Loader2 className="size-3.5 animate-spin" />}
                  {league ? "Reconnect League" : "Connect League"}
                </Button>
                {league && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleDisconnect}
                    className="gap-1.5"
                  >
                    <Unlink className="size-3.5" />
                    Disconnect
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Connected League Experience */}
      {league && selectedTeam && (
        <>
          {/* Team Hero + League Controls */}
          <Card>
            <CardContent className="space-y-4 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3.5">
                  <TeamAvatar
                    logo={selectedTeam.logo}
                    abbrev={selectedTeam.abbrev}
                    name={selectedTeam.name}
                    size="lg"
                  />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold tracking-tight text-foreground">
                        {selectedTeam.name}
                      </h2>
                      <span className="text-sm font-bold tabular-nums text-primary">
                        {league.isH2H
                          ? `${selectedTeam.wins}-${selectedTeam.losses}${selectedTeam.ties > 0 ? `-${selectedTeam.ties}` : ""}`
                          : `${formatEspnStatValue(selectedTeam.totalPoints, 1)} pts`}
                      </span>
                      <Badge variant="secondary" className="text-[0.6875rem]">
                        {ordinal(selectedTeam.rank)} of {league.teams.length}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground/80">
                        {league.name}
                      </span>
                      <span>•</span>
                      <span>
                        {league.leagueFormat === "TOTAL_POINTS"
                          ? "Season Points"
                          : league.leagueFormat === "ROTO"
                            ? "Rotisserie"
                            : league.scoringType.replaceAll("_", " ")}
                      </span>
                      <span>•</span>
                      <Select
                        value={String(selectedTeam.id)}
                        onValueChange={(val) => handleSelectTeam(Number(val))}
                      >
                        <SelectTrigger
                          aria-label="Select team"
                          className="h-6 w-auto min-w-40 px-2 text-[0.6875rem]"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {league.teams.map((t) => (
                              <SelectItem key={t.id} value={String(t.id)}>
                                #{t.rank} {t.name}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleImportRoster}
                    disabled={importingRoster}
                    className="gap-1.5"
                  >
                    {importingRoster ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Download className="size-3.5" />
                    )}
                    Import Roster to Watchlist
                  </Button>
                  {league.watchlistCategories.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleSyncCategories}
                      className="gap-1.5"
                    >
                      <SlidersHorizontal className="size-3.5" />
                      Sync Scoring
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Refresh league"
                    disabled={loading}
                    onClick={() => void fetchLeague(config)}
                  >
                    <RefreshCw
                      className={cn("size-4", loading && "animate-spin")}
                    />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="League settings"
                    onClick={() => setShowSettings((s) => !s)}
                  >
                    <Settings2 className="size-4" />
                  </Button>
                </div>
              </div>

              {/* 3-Card Standing Neighbor Strip (just like ESPN's team header) */}
              {standingNeighbors.length > 1 && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {standingNeighbors.map((t) => {
                    const isMe = t.id === selectedTeam.id;
                    const diff =
                      Math.round((t.totalPoints - selectedTeam.totalPoints) * 10) /
                      10;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSelectTeam(t.id)}
                        className={cn(
                          "flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors",
                          isMe
                            ? "border-primary/50 bg-primary/8"
                            : "border-border bg-muted/25 hover:bg-muted/50"
                        )}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
                              {ordinal(t.rank)} Place
                            </span>
                            {!isMe && !league.isH2H && diff !== 0 && (
                              <span
                                className={cn(
                                  "text-[0.625rem] font-semibold tabular-nums",
                                  diff > 0
                                    ? "text-rose-600 dark:text-rose-400"
                                    : "text-emerald-600 dark:text-emerald-400"
                                )}
                              >
                                {diff > 0 ? `+${diff.toFixed(1)} ahead` : `${Math.abs(diff).toFixed(1)} back`}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex items-center gap-2">
                            <TeamAvatar
                              logo={t.logo}
                              abbrev={t.abbrev}
                              name={t.name}
                            />
                            <span
                              className={cn(
                                "truncate text-xs",
                                isMe
                                  ? "font-bold text-foreground"
                                  : "font-medium text-foreground/90"
                              )}
                            >
                              {t.name}
                            </span>
                          </div>
                        </div>
                        <span className="shrink-0 text-sm font-bold tabular-nums text-foreground">
                          {league.isH2H
                            ? `${t.wins}-${t.losses}`
                            : formatEspnStatValue(t.totalPoints, 1)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Compact Scoring Weights Strip */}
              {!league.isCategoryLeague &&
                league.scoringCategories.some(
                  (c) => c.pointsWeight != null
                ) && (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3 text-[0.6875rem]">
                    <span className="font-semibold text-muted-foreground">
                      League Scoring:
                    </span>
                    {league.scoringCategories
                      .filter(
                        (c) => c.pointsWeight != null && c.pointsWeight !== 0
                      )
                      .map((c) => (
                        <Badge
                          key={c.id}
                          variant="secondary"
                          className="h-5 gap-1 px-1.5 text-[0.625rem] font-medium tabular-nums"
                        >
                          <span>{c.abbrev}</span>
                          <span
                            className={
                              (c.pointsWeight ?? 0) > 0
                                ? "font-bold text-emerald-600 dark:text-emerald-400"
                                : "font-bold text-rose-600 dark:text-rose-400"
                            }
                          >
                            {(c.pointsWeight ?? 0) > 0 ? "+" : ""}
                            {c.pointsWeight}
                          </span>
                        </Badge>
                      ))}
                  </div>
                )}
            </CardContent>
          </Card>

          {actionBanner && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="size-4 shrink-0" />
              <span>{actionBanner}</span>
            </div>
          )}

          {/* League Sub-Tabs */}
          <Tabs
            key={`${league.leagueId}-${league.leagueFormat}`}
            defaultValue={league.isH2H ? "matchup" : "standings"}
            className="space-y-4"
          >
            <TabsList>
              {league.isH2H && (
                <TabsTrigger value="matchup" className="gap-1.5">
                  <Swords className="size-3.5" />
                  My Matchup
                </TabsTrigger>
              )}
              <TabsTrigger value="standings" className="gap-1.5">
                <Trophy className="size-3.5" />
                Standings ({league.teams.length})
              </TabsTrigger>
              <TabsTrigger value="roster" className="gap-1.5">
                <Users className="size-3.5" />
                My Roster ({selectedTeam.roster.length})
              </TabsTrigger>
            </TabsList>

            {/* MY MATCHUP (H2H only) */}
            {league.isH2H && (
              <TabsContent value="matchup" className="space-y-4">
                {myMatchup ? (
                  (() => {
                    const isHome = myMatchup.homeTeamId === selectedTeam.id;
                    const oppId = isHome
                      ? myMatchup.awayTeamId
                      : myMatchup.homeTeamId;
                    const opponent = teamById.get(oppId);
                    const myScore = league.isCategoryLeague
                      ? isHome
                        ? myMatchup.homeCatWins
                        : myMatchup.awayCatWins
                      : isHome
                        ? myMatchup.homeTotalPoints
                        : myMatchup.awayTotalPoints;
                    const oppScore = league.isCategoryLeague
                      ? isHome
                        ? myMatchup.awayCatWins
                        : myMatchup.homeCatWins
                      : isHome
                        ? myMatchup.awayTotalPoints
                        : myMatchup.homeTotalPoints;

                    return (
                      <Card>
                        <CardHeader className="pb-3">
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div>
                              <p className="text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground">
                                Week {myMatchup.matchupPeriodId} Head-to-Head
                              </p>
                              <CardTitle className="mt-0.5 text-base">
                                {selectedTeam.name}{" "}
                                <span className="font-normal text-muted-foreground">
                                  vs
                                </span>{" "}
                                {opponent?.name ?? `Team #${oppId}`}
                              </CardTitle>
                            </div>
                            <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 px-3.5 py-2 tabular-nums">
                              <div className="text-right">
                                <p className="text-[0.625rem] font-semibold text-muted-foreground">
                                  {selectedTeam.abbrev}
                                </p>
                                <p className="text-xl font-bold text-primary">
                                  {formatEspnStatValue(
                                    myScore,
                                    league.isCategoryLeague ? 0 : 1
                                  )}
                                </p>
                              </div>
                              <span className="text-xs font-semibold text-muted-foreground">
                                –
                              </span>
                              <div className="text-left">
                                <p className="text-[0.625rem] font-semibold text-muted-foreground">
                                  {opponent?.abbrev ?? "OPP"}
                                </p>
                                <p className="text-xl font-bold text-foreground">
                                  {formatEspnStatValue(
                                    oppScore,
                                    league.isCategoryLeague ? 0 : 1
                                  )}
                                </p>
                              </div>
                            </div>
                          </div>
                        </CardHeader>

                        {myMatchup.categories.length > 0 && (
                          <CardContent className="p-0">
                            <div className="overflow-x-auto">
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead className="pl-4">
                                      Category
                                    </TableHead>
                                    <TableHead className="text-right">
                                      {selectedTeam.abbrev} (You)
                                    </TableHead>
                                    <TableHead className="pr-4 text-right">
                                      {opponent?.abbrev ?? "OPP"}
                                    </TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {myMatchup.categories.map((cat) => {
                                    const myVal = isHome
                                      ? cat.homeValue
                                      : cat.awayValue;
                                    const oppVal = isHome
                                      ? cat.awayValue
                                      : cat.homeValue;
                                    const iLead =
                                      (isHome && cat.leader === "home") ||
                                      (!isHome && cat.leader === "away");
                                    const oppLeads =
                                      (isHome && cat.leader === "away") ||
                                      (!isHome && cat.leader === "home");

                                    return (
                                      <TableRow key={cat.statId}>
                                        <TableCell className="pl-4">
                                          <span className="text-xs font-semibold text-foreground">
                                            {cat.abbrev}
                                          </span>
                                          <span className="ml-2 hidden text-xs text-muted-foreground sm:inline">
                                            {cat.label}
                                          </span>
                                        </TableCell>
                                        <TableCell
                                          className={cn(
                                            "text-right text-xs tabular-nums",
                                            iLead
                                              ? "font-bold text-emerald-600 dark:text-emerald-400"
                                              : "text-foreground"
                                          )}
                                        >
                                          {formatEspnStatValue(
                                            myVal,
                                            cat.decimals
                                          )}
                                        </TableCell>
                                        <TableCell
                                          className={cn(
                                            "pr-4 text-right text-xs tabular-nums",
                                            oppLeads
                                              ? "font-bold text-rose-600 dark:text-rose-400"
                                              : "text-muted-foreground"
                                          )}
                                        >
                                          {formatEspnStatValue(
                                            oppVal,
                                            cat.decimals
                                          )}
                                        </TableCell>
                                      </TableRow>
                                    );
                                  })}
                                </TableBody>
                              </Table>
                            </div>
                          </CardContent>
                        )}
                      </Card>
                    );
                  })()
                ) : (
                  <Card className="py-8 text-center">
                    <CardContent>
                      <p className="text-sm text-muted-foreground">
                        No active Week {league.currentMatchupPeriod} matchup
                        found for {selectedTeam.name}.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>
            )}

            {/* STANDINGS */}
            <TabsContent value="standings">
              {league.isH2H ? (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold">
                      Head-to-Head Standings
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-12 pl-4">RK</TableHead>
                            <TableHead>TEAM</TableHead>
                            <TableHead className="text-right">W</TableHead>
                            <TableHead className="text-right">L</TableHead>
                            <TableHead className="text-right">T</TableHead>
                            <TableHead className="text-right">WIN%</TableHead>
                            <TableHead className="pr-4 text-right">PF</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {league.teams.map((t) => {
                            const isSelected = t.id === selectedTeam.id;
                            return (
                              <TableRow
                                key={t.id}
                                onClick={() => handleSelectTeam(t.id)}
                                className={cn(
                                  "cursor-pointer",
                                  isSelected && "bg-primary/10"
                                )}
                              >
                                <TableCell className="pl-4 text-xs font-bold tabular-nums text-muted-foreground">
                                  {t.rank}
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <TeamAvatar
                                      logo={t.logo}
                                      abbrev={t.abbrev}
                                      name={t.name}
                                    />
                                    <span
                                      className={cn(
                                        "text-xs",
                                        isSelected
                                          ? "font-bold text-primary"
                                          : "font-medium text-foreground"
                                      )}
                                    >
                                      {t.name}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-right text-xs font-semibold tabular-nums">
                                  {t.wins}
                                </TableCell>
                                <TableCell className="text-right text-xs tabular-nums">
                                  {t.losses}
                                </TableCell>
                                <TableCell className="text-right text-xs tabular-nums text-muted-foreground">
                                  {t.ties}
                                </TableCell>
                                <TableCell className="text-right text-xs tabular-nums">
                                  {formatEspnStatValue(t.winPct, 3)}
                                </TableCell>
                                <TableCell className="pr-4 text-right text-xs tabular-nums text-muted-foreground">
                                  {formatEspnStatValue(t.pointsFor, 1)}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <EspnSeasonPointsStandings
                  league={league}
                  selectedTeamId={selectedTeam.id}
                  onSelectTeam={handleSelectTeam}
                />
              )}
            </TabsContent>

            {/* MY ROSTER (ESPN-Style Skaters + Goalies Tables with Stat Split Picker) */}
            <TabsContent value="roster" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  Showing{" "}
                  <span className="font-semibold text-foreground">
                    {selectedTeam.name}
                  </span>{" "}
                  roster — Active starters, Active Totals, Bench &amp; IR.
                </p>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  value={statSplit}
                  onValueChange={(val) => {
                    if (val) setStatSplit(val as EspnStatSplitKey);
                  }}
                >
                  {STAT_SPLIT_OPTIONS.map((opt) => (
                    <ToggleGroupItem
                      key={opt.key}
                      value={opt.key}
                      className="h-7 px-2 text-[0.6875rem] font-semibold"
                    >
                      {opt.label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>

              <EspnRosterSectionTable
                sectionTitle="Skaters"
                periodLabel={statSplit}
                players={selectedTeam.roster.filter((p) => p.position !== "G")}
                statCols={rosterSkaterCols}
                isDark={isDark}
                showFantasyPoints={!league.isCategoryLeague}
                isGoalieTable={false}
              />

              <EspnRosterSectionTable
                sectionTitle="Goalies"
                periodLabel={statSplit}
                players={selectedTeam.roster.filter((p) => p.position === "G")}
                statCols={rosterGoalieCols}
                isDark={isDark}
                showFantasyPoints={!league.isCategoryLeague}
                isGoalieTable
              />
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
