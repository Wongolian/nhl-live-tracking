"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Search, UserRoundSearch } from "lucide-react";
import type { PlayerSearchResultItem } from "@/app/api/players/search/route";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { jsonFetcher } from "@/lib/fetcher";
import { calculateAge, formatHeightInches } from "@/lib/formatters";
import type {
  EdgeGoalieDetail,
  EdgeSkaterDetail,
  NhlPlayerLandingResponse,
  PlayerAdvancedStatsPayload,
} from "@/lib/nhl";
import {
  NHL_REGULAR_SEASON_GAMES,
  projectSeasonPace,
  shouldShowPlayerPace,
} from "@/lib/schedule-strength";
import { getTeamBarColor } from "@/lib/teams";
import { cn } from "@/lib/utils";

export interface ComparePlayerPayload {
  player: NhlPlayerLandingResponse;
  advancedStats: PlayerAdvancedStatsPayload | null;
  skaterEdge: EdgeSkaterDetail | null;
  goalieEdge: EdgeGoalieDetail | null;
}

const QUICK_SKATERS: { id: string; name: string; team: string; pos: string }[] =
  [
    { id: "8478402", name: "Connor McDavid", team: "EDM", pos: "C" },
    { id: "8477492", name: "Nathan MacKinnon", team: "COL", pos: "C" },
    { id: "8477934", name: "Leon Draisaitl", team: "EDM", pos: "C" },
    { id: "8476453", name: "Nikita Kucherov", team: "TBL", pos: "R" },
    { id: "8479318", name: "Auston Matthews", team: "TOR", pos: "C" },
    { id: "8480069", name: "Cale Makar", team: "COL", pos: "D" },
    { id: "8480800", name: "Quinn Hughes", team: "VAN", pos: "D" },
    { id: "8484144", name: "Connor Bedard", team: "CHI", pos: "C" },
  ];

const QUICK_GOALIES: { id: string; name: string; team: string; pos: string }[] =
  [
    { id: "8476945", name: "Connor Hellebuyck", team: "WPG", pos: "G" },
    { id: "8478048", name: "Igor Shesterkin", team: "NYR", pos: "G" },
    { id: "8476883", name: "Andrei Vasilevskiy", team: "TBL", pos: "G" },
    { id: "8479979", name: "Jake Oettinger", team: "DAL", pos: "G" },
    { id: "8478009", name: "Ilya Sorokin", team: "NYI", pos: "G" },
  ];
export function formatNumber(
  val: number | null | undefined,
  decimals = 0,
): string {
  if (val == null || Number.isNaN(val)) return "—";
  return decimals > 0
    ? val.toFixed(decimals)
    : Math.round(val).toLocaleString();
}

export function formatPercentile(
  pct: number | null | undefined,
): string | null {
  if (pct == null || Number.isNaN(pct)) return null;
  const val = pct <= 1 ? Math.round(pct * 100) : Math.round(pct);
  return `${val}th`;
}

export function PlayerPickerPopover({
  selectedId,
  onSelect,
  triggerLabel,
  preferGoalies,
}: {
  selectedId: string | null;
  onSelect: (playerId: string) => void;
  triggerLabel: string;
  preferGoalies?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 200);
    return () => clearTimeout(timer);
  }, [query]);

  const { data, isLoading } = useSWR<{ results: PlayerSearchResultItem[] }>(
    debounced.length >= 2
      ? `/api/players/search?q=${encodeURIComponent(debounced)}`
      : null,
    jsonFetcher,
    { keepPreviousData: true },
  );

  const quickList = preferGoalies ? QUICK_GOALIES : QUICK_SKATERS;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 text-xs">
          <UserRoundSearch className="size-3.5" />
          {triggerLabel}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-3">
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any NHL player..."
              className="h-8 pl-8 text-xs"
              autoFocus
            />
          </div>

          {debounced.length >= 2 ? (
            <div className="max-h-64 space-y-1 overflow-y-auto">
              {isLoading && !data?.results?.length ? (
                <div className="space-y-1.5 py-2">
                  <Skeleton className="h-9 w-full rounded-md" />
                  <Skeleton className="h-9 w-full rounded-md" />
                  <Skeleton className="h-9 w-full rounded-md" />
                </div>
              ) : data?.results && data.results.length > 0 ? (
                data.results.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      onSelect(hit.id);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted/70",
                      hit.id === selectedId && "bg-primary/10",
                    )}
                  >
                    <Avatar className="size-9 shrink-0 border border-border/60">
                      <AvatarImage
                        src={hit.headshot}
                        alt={hit.name}
                        className="object-cover"
                      />
                      <AvatarFallback className="text-[0.625rem]">
                        {hit.teamAbbrev ?? "NHL"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-foreground">
                        {hit.name}
                      </div>
                      <div className="text-[0.6875rem] text-muted-foreground">
                        {[
                          hit.teamAbbrev,
                          hit.position,
                          hit.sweaterNumber != null
                            ? `#${hit.sweaterNumber}`
                            : null,
                          !hit.active ? "Retired" : null,
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </div>
                    </div>
                  </button>
                ))
              ) : (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No players found for &ldquo;{debounced}&rdquo;
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="text-[0.6875rem] font-medium text-muted-foreground">
                Quick pick ({preferGoalies ? "Goalies" : "Skaters"})
              </div>
              <div className="grid grid-cols-1 gap-1">
                {quickList.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelect(p.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted/70",
                      p.id === selectedId && "bg-primary/10 font-semibold",
                    )}
                  >
                    <span className="truncate text-foreground">{p.name}</span>
                    <span className="shrink-0 text-[0.6875rem] text-muted-foreground">
                      {p.team} • {p.pos}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function PlayerSlotCard({
  slotLabel,
  payload,
  isLoading,
  onSelect,
  isDark,
  isMetric,
  preferGoalies,
}: {
  slotLabel: string;
  payload: ComparePlayerPayload | undefined;
  isLoading: boolean;
  onSelect: (id: string) => void;
  isDark: boolean;
  isMetric: boolean;
  preferGoalies?: boolean;
}) {
  if (isLoading && !payload) {
    return (
      <Card className="p-4 sm:p-5">
        <div className="flex items-center gap-3.5">
          <Skeleton className="size-16 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3.5 w-48" />
          </div>
        </div>
      </Card>
    );
  }

  const player = payload?.player;
  if (!player) {
    return (
      <Card className="flex flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="text-sm font-semibold text-foreground">{slotLabel}</div>
        <p className="text-xs text-muted-foreground">
          Choose an NHL player to compare side by side.
        </p>
        <PlayerPickerPopover
          selectedId={null}
          onSelect={onSelect}
          triggerLabel="Select Player"
          preferGoalies={preferGoalies}
        />
      </Card>
    );
  }

  const fullName = `${player.firstName?.default ?? ""} ${
    player.lastName?.default ?? ""
  }`.trim();
  const teamAbbrev = player.currentTeamAbbrev;
  const teamColor = getTeamBarColor(teamAbbrev, isDark, "#334155");
  const age = calculateAge(player.birthDate);
  const heightLabel = isMetric
    ? player.heightInCentimeters
      ? `${player.heightInCentimeters} cm`
      : formatHeightInches(player.heightInInches)
    : formatHeightInches(player.heightInInches);
  const weightLabel = isMetric
    ? player.weightInKilograms
      ? `${player.weightInKilograms} kg`
      : player.weightInPounds
        ? `${player.weightInPounds} lb`
        : "—"
    : player.weightInPounds
      ? `${player.weightInPounds} lb`
      : "—";

  const cur = player.featuredStats?.regularSeason?.subSeason;
  const gp = cur?.gamesPlayed ?? 0;
  const forecast =
    player.position === "G"
      ? ([
          [cur?.wins, "W"],
          [cur?.shutouts, "SO"],
        ] as const)
      : ([
          [cur?.goals, "G"],
          [cur?.assists, "A"],
          [cur?.points, "PTS"],
        ] as const);
  return (
    <article
      className="opponent"
      style={{
        backgroundImage:
          "linear-gradient(120deg," + teamColor + "99,transparent 68%)",
      }}
    >
      <Avatar>
        <AvatarImage src={player.headshot} alt="" />
        <AvatarFallback>{teamAbbrev}</AvatarFallback>
      </Avatar>
      <div>
        <small>
          {player.position}{" "}
          {player.sweaterNumber != null && "#" + player.sweaterNumber}{" "}
          {teamAbbrev && (
            <Link href={"/teams/" + teamAbbrev}> · {teamAbbrev}</Link>
          )}
        </small>
        <h2>
          <Link href={"/player/" + player.playerId}>{fullName} ↗</Link>
        </h2>
        <p>
          {age && "Age " + age + " · "}
          {heightLabel} · {weightLabel} ·{" "}
          {player.position === "G" ? "Catches" : "Shoots"}{" "}
          {player.shootsCatches ?? "–"}
        </p>
      </div>
      <PlayerPickerPopover
        selectedId={String(player.playerId)}
        onSelect={onSelect}
        triggerLabel="Change"
        preferGoalies={preferGoalies}
      />
      <footer>
        <span>
          {player.draftDetails?.year
            ? player.draftDetails.year +
              " · #" +
              player.draftDetails.overallPick +
              " " +
              (player.draftDetails.teamAbbrev ?? "")
            : "Undrafted"}
        </span>
        {shouldShowPlayerPace(
          player.isActive,
          player.featuredStats?.season,
          gp,
        ) && (
          <b>
            {NHL_REGULAR_SEASON_GAMES} GP pace ·{" "}
            {forecast
              .map(([n, label]) => projectSeasonPace(n, gp) + " " + label)
              .join(" / ")}
          </b>
        )}
      </footer>
    </article>
  );
}
interface MetricRowProps {
  label: string;
  aValue: number | null | undefined;
  bValue: number | null | undefined;
  aDisplay: string;
  bDisplay: string;
  aSub?: string | null;
  bSub?: string | null;
  lowerIsBetter?: boolean;
  aColor: string;
  bColor: string;
}

export function ComparisonMetricRow({
  label,
  aValue,
  bValue,
  aDisplay,
  bDisplay,
  aSub,
  bSub,
  lowerIsBetter = false,
  aColor,
  bColor,
}: MetricRowProps) {
  const hasA = aValue != null && !Number.isNaN(aValue);
  const hasB = bValue != null && !Number.isNaN(bValue);

  let winner: "a" | "b" | "tie" | null = null;
  if (hasA && hasB) {
    if (Math.abs(aValue - bValue) < 1e-6) {
      winner = "tie";
    } else if (lowerIsBetter) {
      winner = aValue < bValue ? "a" : "b";
    } else {
      winner = aValue > bValue ? "a" : "b";
    }
  }

  // Normalized share widths for mirrored tug-of-war bar
  let aPct = 50;
  let bPct = 50;
  if (hasA && hasB) {
    const absA = Math.max(0, Math.abs(aValue));
    const absB = Math.max(0, Math.abs(bValue));
    const total = absA + absB;
    if (total > 0) {
      if (lowerIsBetter) {
        // Invert so lower value gets longer visual bar
        aPct = Math.round((absB / total) * 100);
        bPct = 100 - aPct;
      } else {
        aPct = Math.round((absA / total) * 100);
        bPct = 100 - aPct;
      }
      aPct = Math.max(12, Math.min(88, aPct));
      bPct = 100 - aPct;
    }
  }

  return (
    <div className="space-y-1.5 py-2.5 first:pt-1 last:pb-1">
      <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 sm:gap-4">
        <div className="flex items-baseline gap-1.5">
          <span
            className={cn(
              "text-sm tabular-nums sm:text-base",
              winner === "a"
                ? "font-bold text-foreground"
                : "font-medium text-muted-foreground",
            )}
          >
            {aDisplay}
          </span>
          {aSub && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground tabular-nums">
              {aSub}
            </span>
          )}
        </div>

        <div className="text-center text-xs font-medium text-muted-foreground">
          {label}
        </div>

        <div className="flex items-baseline justify-end gap-1.5">
          {bSub && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground tabular-nums">
              {bSub}
            </span>
          )}
          <span
            className={cn(
              "text-sm tabular-nums sm:text-base",
              winner === "b"
                ? "font-bold text-foreground"
                : "font-medium text-muted-foreground",
            )}
          >
            {bDisplay}
          </span>
        </div>
      </div>

      {/* Dual tug-of-war bar */}
      <div className="grid grid-cols-2 gap-1">
        <div className="flex h-1.5 justify-end overflow-hidden rounded-l-full bg-muted/70">
          <div
            className="h-full rounded-l-full transition-all duration-300"
            style={{
              width: hasA ? `${aPct}%` : "0%",
              backgroundColor: aColor,
              opacity: winner === "a" || winner === "tie" ? 0.95 : 0.4,
            }}
          />
        </div>
        <div className="flex h-1.5 justify-start overflow-hidden rounded-r-full bg-muted/70">
          <div
            className="h-full rounded-r-full transition-all duration-300"
            style={{
              width: hasB ? `${bPct}%` : "0%",
              backgroundColor: bColor,
              opacity: winner === "b" || winner === "tie" ? 0.95 : 0.4,
            }}
          />
        </div>
      </div>
    </div>
  );
}
