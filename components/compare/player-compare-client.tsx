"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import {
  ArrowLeftRight,
  Gauge,
  Scale,
  Sparkles,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PLAYER_ID_REGEX } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import {
  formatGaa,
  formatPct,
  formatPlusMinus,
  formatSavePct,
  formatSecondsToToi,
} from "@/lib/formatters";
import {
  NHL_REGULAR_SEASON_GAMES,
  projectSeasonPace,
} from "@/lib/schedule-strength";
import {
  getDistinctTeamBarColors,
  getTeamByAbbrev,
} from "@/lib/teams";
import { setStoredUnitSystem, useUnitSystem } from "@/lib/units";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import {
  ComparisonMetricRow,
  formatNumber,
  formatPercentile,
  PlayerSlotCard,
  type ComparePlayerPayload,
} from "./player-compare-cards";

const TeamCompareClient = dynamic(
  () => import("./team-compare-client").then((m) => m.TeamCompareClient),
  {
    ssr: false,
    loading: () => <Skeleton className="h-96 w-full rounded-xl" />,
  }
);

interface QuickPreset {
  label: string;
  a: string;
  b: string;
}

const MATCHUP_PRESETS: QuickPreset[] = [
  { label: "McDavid vs MacKinnon", a: "8478402", b: "8477492" },
  { label: "Draisaitl vs Kucherov", a: "8477934", b: "8476453" },
  { label: "Matthews vs Pastrnak", a: "8479318", b: "8477956" },
  { label: "Makar vs Q. Hughes", a: "8480069", b: "8480800" },
  { label: "Hellebuyck vs Shesterkin", a: "8476945", b: "8478048" },
];


export function PlayerCompareClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isDark = useIsDarkTheme();
  const unit = useUnitSystem();
  const isMetric = unit === "metric";

  const mode = searchParams.get("mode") === "teams" ? "teams" : "players";
  const rawTa = searchParams.get("ta");
  const rawTb = searchParams.get("tb");
  const teamA = (rawTa && getTeamByAbbrev(rawTa)?.abbrev) ?? "EDM";
  const teamB =
    (rawTb && getTeamByAbbrev(rawTb)?.abbrev) ??
    (teamA === "COL" ? "EDM" : "COL");

  const paramA = searchParams.get("a");
  const paramB = searchParams.get("b");

  const validA = paramA && PLAYER_ID_REGEX.test(paramA) ? paramA : null;
  const validB = paramB && PLAYER_ID_REGEX.test(paramB) ? paramB : null;

  const idA = validA ?? "8478402"; // Connor McDavid default
  // If user came from a player profile (?a=ID without b), pick a sensible peer
  const idB =
    validB ??
    (idA === "8477492" ? "8478402" : "8477492"); // Nathan MacKinnon default

  const updatePlayers = (nextA: string, nextB: string) => {
    const params = new URLSearchParams();
    params.set("a", nextA);
    params.set("b", nextB);
    router.replace(`/compare?${params.toString()}`, { scroll: false });
  };

  const updateTeams = (nextA: string, nextB: string) => {
    const params = new URLSearchParams();
    params.set("mode", "teams");
    params.set("ta", nextA);
    params.set("tb", nextB);
    router.replace(`/compare?${params.toString()}`, { scroll: false });
  };

  const { data: dataA, isLoading: loadingA } = useSWR<ComparePlayerPayload>(
    mode === "players" ? `/api/player/${idA}/compare` : null,
    jsonFetcher,
    { revalidateOnFocus: false }
  );

  const { data: dataB, isLoading: loadingB } = useSWR<ComparePlayerPayload>(
    mode === "players" ? `/api/player/${idB}/compare` : null,
    jsonFetcher,
    { revalidateOnFocus: false }
  );

  const playerA = dataA?.player;
  const playerB = dataB?.player;
  const isGoalieA = playerA?.position === "G";
  const isGoalieB = playerB?.position === "G";
  const bothReady = Boolean(playerA && playerB);
  const positionMismatch = bothReady && isGoalieA !== isGoalieB;

  const [aColor, bColor] = getDistinctTeamBarColors(
    playerA?.currentTeamAbbrev,
    playerB?.currentTeamAbbrev,
    isDark,
    "#2563eb",
    "#e11d48"
  );

  const skaterAdvA = dataA?.advancedStats?.skaterSeasons?.[0] ?? null;
  const skaterAdvB = dataB?.advancedStats?.skaterSeasons?.[0] ?? null;
  const goalieAdvA = dataA?.advancedStats?.goalieSeasons?.[0] ?? null;
  const goalieAdvB = dataB?.advancedStats?.goalieSeasons?.[0] ?? null;

  const skaterMetrics = useMemo(() => {
    if (!playerA || !playerB || isGoalieA || isGoalieB) return null;
    const curA = playerA.featuredStats?.regularSeason?.subSeason;
    const curB = playerB.featuredStats?.regularSeason?.subSeason;
    const carA =
      playerA.careerTotals?.regularSeason ??
      playerA.featuredStats?.regularSeason?.career;
    const carB =
      playerB.careerTotals?.regularSeason ??
      playerB.featuredStats?.regularSeason?.career;

    const gpA = curA?.gamesPlayed ?? 0;
    const gpB = curB?.gamesPlayed ?? 0;
    const ppgA = gpA > 0 && curA?.points != null ? curA.points / gpA : null;
    const ppgB = gpB > 0 && curB?.points != null ? curB.points / gpB : null;

    const carGpA = carA?.gamesPlayed ?? 0;
    const carGpB = carB?.gamesPlayed ?? 0;
    const carPpgA =
      carGpA > 0 && carA?.points != null ? carA.points / carGpA : null;
    const carPpgB =
      carGpB > 0 && carB?.points != null ? carB.points / carGpB : null;
    const paceGA =
      carGpA > 0 && carA?.goals != null
        ? (carA.goals / carGpA) * NHL_REGULAR_SEASON_GAMES
        : null;
    const paceGB =
      carGpB > 0 && carB?.goals != null
        ? (carB.goals / carGpB) * NHL_REGULAR_SEASON_GAMES
        : null;
    const pacePtsA =
      carPpgA != null ? carPpgA * NHL_REGULAR_SEASON_GAMES : null;
    const pacePtsB =
      carPpgB != null ? carPpgB * NHL_REGULAR_SEASON_GAMES : null;
    const curPaceGA = projectSeasonPace(curA?.goals, gpA);
    const curPaceGB = projectSeasonPace(curB?.goals, gpB);
    const curPacePtsA = projectSeasonPace(curA?.points, gpA);
    const curPacePtsB = projectSeasonPace(curB?.points, gpB);

    const edgeA = dataA?.skaterEdge;
    const edgeB = dataB?.skaterEdge;
    const hdA = edgeA?.sogSummary?.find((s) => s.locationCode === "high");
    const hdB = edgeB?.sogSummary?.find((s) => s.locationCode === "high");

    const speedUnit = isMetric ? "km/h" : "mph";
    const distUnit = isMetric ? "km" : "mi";
    const maxSpeedA = isMetric
      ? edgeA?.skatingSpeed?.speedMax?.metric
      : edgeA?.skatingSpeed?.speedMax?.imperial;
    const maxSpeedB = isMetric
      ? edgeB?.skatingSpeed?.speedMax?.metric
      : edgeB?.skatingSpeed?.speedMax?.imperial;
    const shotSpeedA = isMetric
      ? edgeA?.topShotSpeed?.metric
      : edgeA?.topShotSpeed?.imperial;
    const shotSpeedB = isMetric
      ? edgeB?.topShotSpeed?.metric
      : edgeB?.topShotSpeed?.imperial;
    const distA = isMetric
      ? edgeA?.totalDistanceSkated?.metric
      : edgeA?.totalDistanceSkated?.imperial;
    const distB = isMetric
      ? edgeB?.totalDistanceSkated?.metric
      : edgeB?.totalDistanceSkated?.imperial;

    return {
      current: [
        {
          label: "Games Played",
          aValue: curA?.gamesPlayed,
          bValue: curB?.gamesPlayed,
          aDisplay: formatNumber(curA?.gamesPlayed),
          bDisplay: formatNumber(curB?.gamesPlayed),
        },
        {
          label: "Goals",
          aValue: curA?.goals,
          bValue: curB?.goals,
          aDisplay: formatNumber(curA?.goals),
          bDisplay: formatNumber(curB?.goals),
        },
        {
          label: "Assists",
          aValue: curA?.assists,
          bValue: curB?.assists,
          aDisplay: formatNumber(curA?.assists),
          bDisplay: formatNumber(curB?.assists),
        },
        {
          label: "Points",
          aValue: curA?.points,
          bValue: curB?.points,
          aDisplay: formatNumber(curA?.points),
          bDisplay: formatNumber(curB?.points),
        },
        {
          label: "Points / Game",
          aValue: ppgA,
          bValue: ppgB,
          aDisplay: formatNumber(ppgA, 2),
          bDisplay: formatNumber(ppgB, 2),
        },
        {
          label: `On Pace: Goals (${NHL_REGULAR_SEASON_GAMES} GP)`,
          aValue: curPaceGA,
          bValue: curPaceGB,
          aDisplay: formatNumber(curPaceGA),
          bDisplay: formatNumber(curPaceGB),
        },
        {
          label: `On Pace: Points (${NHL_REGULAR_SEASON_GAMES} GP)`,
          aValue: curPacePtsA,
          bValue: curPacePtsB,
          aDisplay: formatNumber(curPacePtsA),
          bDisplay: formatNumber(curPacePtsB),
        },
        {
          label: "Plus / Minus",
          aValue: curA?.plusMinus,
          bValue: curB?.plusMinus,
          aDisplay: formatPlusMinus(curA?.plusMinus),
          bDisplay: formatPlusMinus(curB?.plusMinus),
        },
        {
          label: "Power Play Goals",
          aValue: curA?.powerPlayGoals,
          bValue: curB?.powerPlayGoals,
          aDisplay: formatNumber(curA?.powerPlayGoals),
          bDisplay: formatNumber(curB?.powerPlayGoals),
        },
        {
          label: "Shots on Goal",
          aValue: curA?.shots,
          bValue: curB?.shots,
          aDisplay: formatNumber(curA?.shots),
          bDisplay: formatNumber(curB?.shots),
        },
        {
          label: "Shooting %",
          aValue: curA?.shootingPctg,
          bValue: curB?.shootingPctg,
          aDisplay: formatPct(curA?.shootingPctg),
          bDisplay: formatPct(curB?.shootingPctg),
        },
        {
          label: "Avg TOI / Game",
          aValue: skaterAdvA?.timeOnIcePerGame,
          bValue: skaterAdvB?.timeOnIcePerGame,
          aDisplay: formatSecondsToToi(skaterAdvA?.timeOnIcePerGame),
          bDisplay: formatSecondsToToi(skaterAdvB?.timeOnIcePerGame),
        },
      ],
      career: [
        {
          label: "Career GP",
          aValue: carA?.gamesPlayed,
          bValue: carB?.gamesPlayed,
          aDisplay: formatNumber(carA?.gamesPlayed),
          bDisplay: formatNumber(carB?.gamesPlayed),
        },
        {
          label: "Career Goals",
          aValue: carA?.goals,
          bValue: carB?.goals,
          aDisplay: formatNumber(carA?.goals),
          bDisplay: formatNumber(carB?.goals),
        },
        {
          label: "Career Assists",
          aValue: carA?.assists,
          bValue: carB?.assists,
          aDisplay: formatNumber(carA?.assists),
          bDisplay: formatNumber(carB?.assists),
        },
        {
          label: "Career Points",
          aValue: carA?.points,
          bValue: carB?.points,
          aDisplay: formatNumber(carA?.points),
          bDisplay: formatNumber(carB?.points),
        },
        {
          label: "Career P/GP",
          aValue: carPpgA,
          bValue: carPpgB,
          aDisplay: formatNumber(carPpgA, 2),
          bDisplay: formatNumber(carPpgB, 2),
        },
        {
          label: `${NHL_REGULAR_SEASON_GAMES}-Game Goal Pace`,
          aValue: paceGA,
          bValue: paceGB,
          aDisplay: formatNumber(paceGA, 1),
          bDisplay: formatNumber(paceGB, 1),
        },
        {
          label: `${NHL_REGULAR_SEASON_GAMES}-Game Points Pace`,
          aValue: pacePtsA,
          bValue: pacePtsB,
          aDisplay: formatNumber(pacePtsA, 1),
          bDisplay: formatNumber(pacePtsB, 1),
        },
      ],
      advanced: [
        {
          label: "Corsi For % (5v5)",
          aValue: skaterAdvA?.satPct,
          bValue: skaterAdvB?.satPct,
          aDisplay: formatPct(skaterAdvA?.satPct),
          bDisplay: formatPct(skaterAdvB?.satPct),
        },
        {
          label: "Corsi Rel %",
          aValue: skaterAdvA?.satRelative,
          bValue: skaterAdvB?.satRelative,
          aDisplay:
            skaterAdvA?.satRelative != null
              ? `${skaterAdvA.satRelative > 0 ? "+" : ""}${skaterAdvA.satRelative.toFixed(1)}%`
              : "—",
          bDisplay:
            skaterAdvB?.satRelative != null
              ? `${skaterAdvB.satRelative > 0 ? "+" : ""}${skaterAdvB.satRelative.toFixed(1)}%`
              : "—",
        },
        {
          label: "Fenwick For % (5v5)",
          aValue: skaterAdvA?.usatPct,
          bValue: skaterAdvB?.usatPct,
          aDisplay: formatPct(skaterAdvA?.usatPct),
          bDisplay: formatPct(skaterAdvB?.usatPct),
        },
        {
          label: "PDO",
          aValue: skaterAdvA?.pdo,
          bValue: skaterAdvB?.pdo,
          aDisplay:
            skaterAdvA?.pdo != null
              ? (skaterAdvA.pdo <= 2 ? skaterAdvA.pdo * 100 : skaterAdvA.pdo).toFixed(1)
              : "—",
          bDisplay:
            skaterAdvB?.pdo != null
              ? (skaterAdvB.pdo <= 2 ? skaterAdvB.pdo * 100 : skaterAdvB.pdo).toFixed(1)
              : "—",
        },
        {
          label: "Offensive Zone Start %",
          aValue: skaterAdvA?.offensiveZoneStartPct,
          bValue: skaterAdvB?.offensiveZoneStartPct,
          aDisplay: formatPct(skaterAdvA?.offensiveZoneStartPct),
          bDisplay: formatPct(skaterAdvB?.offensiveZoneStartPct),
        },
        {
          label: "5v5 Goals / 60",
          aValue: skaterAdvA?.goalsPer605v5,
          bValue: skaterAdvB?.goalsPer605v5,
          aDisplay: formatNumber(skaterAdvA?.goalsPer605v5, 2),
          bDisplay: formatNumber(skaterAdvB?.goalsPer605v5, 2),
        },
        {
          label: "5v5 Points / 60",
          aValue: skaterAdvA?.pointsPer605v5,
          bValue: skaterAdvB?.pointsPer605v5,
          aDisplay: formatNumber(skaterAdvA?.pointsPer605v5, 2),
          bDisplay: formatNumber(skaterAdvB?.pointsPer605v5, 2),
        },
        {
          label: "Shots / 60",
          aValue: skaterAdvA?.individualShotsPer60,
          bValue: skaterAdvB?.individualShotsPer60,
          aDisplay: formatNumber(skaterAdvA?.individualShotsPer60, 2),
          bDisplay: formatNumber(skaterAdvB?.individualShotsPer60, 2),
        },
        {
          label: "Hits / 60",
          aValue: skaterAdvA?.hitsPer60,
          bValue: skaterAdvB?.hitsPer60,
          aDisplay: formatNumber(skaterAdvA?.hitsPer60, 2),
          bDisplay: formatNumber(skaterAdvB?.hitsPer60, 2),
        },
        {
          label: "Blocks / 60",
          aValue: skaterAdvA?.blocksPer60,
          bValue: skaterAdvB?.blocksPer60,
          aDisplay: formatNumber(skaterAdvA?.blocksPer60, 2),
          bDisplay: formatNumber(skaterAdvB?.blocksPer60, 2),
        },
      ],
      edge: [
        {
          label: `Top Skating Speed (${speedUnit})`,
          aValue: maxSpeedA,
          bValue: maxSpeedB,
          aDisplay: maxSpeedA != null ? `${maxSpeedA.toFixed(2)} ${speedUnit}` : "—",
          bDisplay: maxSpeedB != null ? `${maxSpeedB.toFixed(2)} ${speedUnit}` : "—",
          aSub: formatPercentile(edgeA?.skatingSpeed?.speedMax?.percentile),
          bSub: formatPercentile(edgeB?.skatingSpeed?.speedMax?.percentile),
        },
        {
          label: isMetric ? "32+ km/h Speed Bursts" : "20+ mph Speed Bursts",
          aValue: edgeA?.skatingSpeed?.burstsOver20?.value,
          bValue: edgeB?.skatingSpeed?.burstsOver20?.value,
          aDisplay: formatNumber(edgeA?.skatingSpeed?.burstsOver20?.value),
          bDisplay: formatNumber(edgeB?.skatingSpeed?.burstsOver20?.value),
          aSub: formatPercentile(edgeA?.skatingSpeed?.burstsOver20?.percentile),
          bSub: formatPercentile(edgeB?.skatingSpeed?.burstsOver20?.percentile),
        },
        {
          label: `Top Shot Speed (${speedUnit})`,
          aValue: shotSpeedA,
          bValue: shotSpeedB,
          aDisplay:
            shotSpeedA != null ? `${shotSpeedA.toFixed(1)} ${speedUnit}` : "—",
          bDisplay:
            shotSpeedB != null ? `${shotSpeedB.toFixed(1)} ${speedUnit}` : "—",
          aSub: formatPercentile(edgeA?.topShotSpeed?.percentile),
          bSub: formatPercentile(edgeB?.topShotSpeed?.percentile),
        },
        {
          label: `Total Skating Distance (${distUnit})`,
          aValue: distA,
          bValue: distB,
          aDisplay: distA != null ? `${distA.toFixed(1)} ${distUnit}` : "—",
          bDisplay: distB != null ? `${distB.toFixed(1)} ${distUnit}` : "—",
          aSub: formatPercentile(edgeA?.totalDistanceSkated?.percentile),
          bSub: formatPercentile(edgeB?.totalDistanceSkated?.percentile),
        },
        {
          label: "Offensive Zone Time %",
          aValue: edgeA?.zoneTimeDetails?.offensiveZonePctg,
          bValue: edgeB?.zoneTimeDetails?.offensiveZonePctg,
          aDisplay: formatPct(edgeA?.zoneTimeDetails?.offensiveZonePctg),
          bDisplay: formatPct(edgeB?.zoneTimeDetails?.offensiveZonePctg),
          aSub: formatPercentile(
            edgeA?.zoneTimeDetails?.offensiveZonePercentile
          ),
          bSub: formatPercentile(
            edgeB?.zoneTimeDetails?.offensiveZonePercentile
          ),
        },
        {
          label: "High-Danger Shots",
          aValue: hdA?.shots,
          bValue: hdB?.shots,
          aDisplay: formatNumber(hdA?.shots),
          bDisplay: formatNumber(hdB?.shots),
          aSub: formatPercentile(hdA?.shotsPercentile),
          bSub: formatPercentile(hdB?.shotsPercentile),
        },
        {
          label: "High-Danger SH%",
          aValue: hdA?.shootingPctg,
          bValue: hdB?.shootingPctg,
          aDisplay: formatPct(hdA?.shootingPctg),
          bDisplay: formatPct(hdB?.shootingPctg),
          aSub: formatPercentile(hdA?.shootingPctgPercentile),
          bSub: formatPercentile(hdB?.shootingPctgPercentile),
        },
      ],
    };
  }, [
    playerA,
    playerB,
    isGoalieA,
    isGoalieB,
    skaterAdvA,
    skaterAdvB,
    dataA?.skaterEdge,
    dataB?.skaterEdge,
    isMetric,
  ]);

  const goalieMetrics = useMemo(() => {
    if (!playerA || !playerB || !isGoalieA || !isGoalieB) return null;
    const curA = playerA.featuredStats?.regularSeason?.subSeason;
    const curB = playerB.featuredStats?.regularSeason?.subSeason;
    const carA =
      playerA.careerTotals?.regularSeason ??
      playerA.featuredStats?.regularSeason?.career;
    const carB =
      playerB.careerTotals?.regularSeason ??
      playerB.featuredStats?.regularSeason?.career;
    const edgeA = dataA?.goalieEdge;
    const edgeB = dataB?.goalieEdge;
    const hdA = edgeA?.shotLocationSummary?.find(
      (s) => s.locationCode === "high"
    );
    const hdB = edgeB?.shotLocationSummary?.find(
      (s) => s.locationCode === "high"
    );
    const midA = edgeA?.shotLocationSummary?.find(
      (s) => s.locationCode === "mid"
    );
    const midB = edgeB?.shotLocationSummary?.find(
      (s) => s.locationCode === "mid"
    );

    return {
      current: [
        {
          label: "Games Played",
          aValue: curA?.gamesPlayed,
          bValue: curB?.gamesPlayed,
          aDisplay: formatNumber(curA?.gamesPlayed),
          bDisplay: formatNumber(curB?.gamesPlayed),
        },
        {
          label: "Wins",
          aValue: curA?.wins,
          bValue: curB?.wins,
          aDisplay: formatNumber(curA?.wins),
          bDisplay: formatNumber(curB?.wins),
        },
        {
          label: `On Pace: Wins (${NHL_REGULAR_SEASON_GAMES} GP)`,
          aValue: projectSeasonPace(curA?.wins, curA?.gamesPlayed),
          bValue: projectSeasonPace(curB?.wins, curB?.gamesPlayed),
          aDisplay: formatNumber(
            projectSeasonPace(curA?.wins, curA?.gamesPlayed)
          ),
          bDisplay: formatNumber(
            projectSeasonPace(curB?.wins, curB?.gamesPlayed)
          ),
        },
        {
          label: "Save %",
          aValue: curA?.savePctg,
          bValue: curB?.savePctg,
          aDisplay: formatSavePct(curA?.savePctg),
          bDisplay: formatSavePct(curB?.savePctg),
        },
        {
          label: "Goals Against Avg",
          aValue: curA?.goalsAgainstAvg,
          bValue: curB?.goalsAgainstAvg,
          aDisplay: formatGaa(curA?.goalsAgainstAvg),
          bDisplay: formatGaa(curB?.goalsAgainstAvg),
          lowerIsBetter: true,
        },
        {
          label: "Shutouts",
          aValue: curA?.shutouts,
          bValue: curB?.shutouts,
          aDisplay: formatNumber(curA?.shutouts),
          bDisplay: formatNumber(curB?.shutouts),
        },
        {
          label: "Saves",
          aValue: goalieAdvA?.saves,
          bValue: goalieAdvB?.saves,
          aDisplay: formatNumber(goalieAdvA?.saves),
          bDisplay: formatNumber(goalieAdvB?.saves),
        },
      ],
      career: [
        {
          label: "Career GP",
          aValue: carA?.gamesPlayed,
          bValue: carB?.gamesPlayed,
          aDisplay: formatNumber(carA?.gamesPlayed),
          bDisplay: formatNumber(carB?.gamesPlayed),
        },
        {
          label: "Career Wins",
          aValue: carA?.wins,
          bValue: carB?.wins,
          aDisplay: formatNumber(carA?.wins),
          bDisplay: formatNumber(carB?.wins),
        },
        {
          label: "Career Save %",
          aValue: carA?.savePctg,
          bValue: carB?.savePctg,
          aDisplay: formatSavePct(carA?.savePctg),
          bDisplay: formatSavePct(carB?.savePctg),
        },
        {
          label: "Career GAA",
          aValue: carA?.goalsAgainstAvg,
          bValue: carB?.goalsAgainstAvg,
          aDisplay: formatGaa(carA?.goalsAgainstAvg),
          bDisplay: formatGaa(carB?.goalsAgainstAvg),
          lowerIsBetter: true,
        },
        {
          label: "Career Shutouts",
          aValue: carA?.shutouts,
          bValue: carB?.shutouts,
          aDisplay: formatNumber(carA?.shutouts),
          bDisplay: formatNumber(carB?.shutouts),
        },
      ],
      advanced: [
        {
          label: "Quality Starts %",
          aValue: goalieAdvA?.qualityStartsPct,
          bValue: goalieAdvB?.qualityStartsPct,
          aDisplay: formatPct(goalieAdvA?.qualityStartsPct),
          bDisplay: formatPct(goalieAdvB?.qualityStartsPct),
        },
        {
          label: "Even-Strength SV%",
          aValue: goalieAdvA?.evSavePct,
          bValue: goalieAdvB?.evSavePct,
          aDisplay: formatSavePct(goalieAdvA?.evSavePct),
          bDisplay: formatSavePct(goalieAdvB?.evSavePct),
        },
        {
          label: "Power Play SV%",
          aValue: goalieAdvA?.ppSavePct,
          bValue: goalieAdvB?.ppSavePct,
          aDisplay: formatSavePct(goalieAdvA?.ppSavePct),
          bDisplay: formatSavePct(goalieAdvB?.ppSavePct),
        },
        {
          label: "Shorthanded SV%",
          aValue: goalieAdvA?.shSavePct,
          bValue: goalieAdvB?.shSavePct,
          aDisplay: formatSavePct(goalieAdvA?.shSavePct),
          bDisplay: formatSavePct(goalieAdvB?.shSavePct),
        },
        {
          label: "Shots Against / 60",
          aValue: goalieAdvA?.shotsAgainstPer60,
          bValue: goalieAdvB?.shotsAgainstPer60,
          aDisplay: formatNumber(goalieAdvA?.shotsAgainstPer60, 1),
          bDisplay: formatNumber(goalieAdvB?.shotsAgainstPer60, 1),
        },
      ],
      edge: [
        {
          label: "Games Above .900",
          aValue: edgeA?.stats?.gamesAbove900?.value,
          bValue: edgeB?.stats?.gamesAbove900?.value,
          aDisplay: formatPct(edgeA?.stats?.gamesAbove900?.value),
          bDisplay: formatPct(edgeB?.stats?.gamesAbove900?.value),
          aSub: formatPercentile(edgeA?.stats?.gamesAbove900?.percentile),
          bSub: formatPercentile(edgeB?.stats?.gamesAbove900?.percentile),
        },
        {
          label: "Goal Differential / 60",
          aValue: edgeA?.stats?.goalDifferentialPer60?.value,
          bValue: edgeB?.stats?.goalDifferentialPer60?.value,
          aDisplay: formatNumber(edgeA?.stats?.goalDifferentialPer60?.value, 2),
          bDisplay: formatNumber(edgeB?.stats?.goalDifferentialPer60?.value, 2),
          aSub: formatPercentile(edgeA?.stats?.goalDifferentialPer60?.percentile),
          bSub: formatPercentile(edgeB?.stats?.goalDifferentialPer60?.percentile),
        },
        {
          label: "High-Danger SV%",
          aValue: hdA?.savePctg,
          bValue: hdB?.savePctg,
          aDisplay: formatSavePct(hdA?.savePctg),
          bDisplay: formatSavePct(hdB?.savePctg),
          aSub: formatPercentile(hdA?.savePctgPercentile),
          bSub: formatPercentile(hdB?.savePctgPercentile),
        },
        {
          label: "Mid-Range SV%",
          aValue: midA?.savePctg,
          bValue: midB?.savePctg,
          aDisplay: formatSavePct(midA?.savePctg),
          bDisplay: formatSavePct(midB?.savePctg),
          aSub: formatPercentile(midA?.savePctgPercentile),
          bSub: formatPercentile(midB?.savePctgPercentile),
        },
      ],
    };
  }, [
    playerA,
    playerB,
    isGoalieA,
    isGoalieB,
    goalieAdvA,
    goalieAdvB,
    dataA?.goalieEdge,
    dataB?.goalieEdge,
  ]);

  const activeSections = isGoalieA && isGoalieB ? goalieMetrics : skaterMetrics;

  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-3 sm:px-5 lg:px-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Scale className="size-5 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Head-to-Head Comparison
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            {mode === "teams"
              ? `Compare any two NHL clubs across standings, ${NHL_REGULAR_SEASON_GAMES}-game pace, remaining schedule difficulty, and NHL EDGE team tracking.`
              : "Side-by-side season stats, career pace, 5v5 possession, per-60 rates, and NHL EDGE tracking percentiles."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => updatePlayers(idA, idB)}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors",
                mode === "players"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Players
            </button>
            <button
              type="button"
              onClick={() => updateTeams(teamA, teamB)}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors",
                mode === "teams"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Teams
            </button>
          </div>

          <div className="inline-flex items-center rounded-lg border border-border bg-muted/50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setStoredUnitSystem("imperial")}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium transition-colors",
                !isMetric
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Imperial
            </button>
            <button
              type="button"
              onClick={() => setStoredUnitSystem("metric")}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium transition-colors",
                isMetric
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Metric
            </button>
          </div>
        </div>
      </div>

      {mode === "teams" ? (
        <TeamCompareClient
          teamA={teamA}
          teamB={teamB}
          onChangeTeams={updateTeams}
        />
      ) : (
        <>
          {/* Quick Matchup Presets */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-medium text-muted-foreground">
          Featured matchups:
        </span>
        {MATCHUP_PRESETS.map((preset) => {
          const active =
            (idA === preset.a && idB === preset.b) ||
            (idA === preset.b && idB === preset.a);
          return (
            <Button
              key={preset.label}
              variant={active ? "default" : "outline"}
              size="sm"
              className="h-7 rounded-full px-3 text-xs"
              onClick={() => updatePlayers(preset.a, preset.b)}
            >
              {preset.label}
            </Button>
          );
        })}
      </div>

      {/* Player Picker Header Grid */}
      <div className="relative grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto_1fr] md:items-center">
        <PlayerSlotCard
          slotLabel="Player A"
          payload={dataA}
          isLoading={loadingA}
          onSelect={(nextId) => updatePlayers(nextId, idB)}
          isDark={isDark}
          isMetric={isMetric}
          preferGoalies={isGoalieB}
        />

        <div className="flex justify-center">
          <Button
            variant="outline"
            size="icon"
            className="size-9 rounded-full"
            onClick={() => updatePlayers(idB, idA)}
            title="Swap players"
            aria-label="Swap players"
          >
            <ArrowLeftRight className="size-4" />
          </Button>
        </div>

        <PlayerSlotCard
          slotLabel="Player B"
          payload={dataB}
          isLoading={loadingB}
          onSelect={(nextId) => updatePlayers(idA, nextId)}
          isDark={isDark}
          isMetric={isMetric}
          preferGoalies={isGoalieA}
        />
      </div>

      {/* Position Mismatch Warning */}
      {positionMismatch && (
        <Card className="border-amber-500/30 bg-amber-500/5 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">
                Skater vs. Goalie selected
              </h3>
              <p className="text-xs text-muted-foreground">
                Skaters and goaltenders track completely different statistical
                categories. Pick two skaters or two goalies for a direct
                head-to-head breakdown.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                if (isGoalieA) {
                  updatePlayers(idA, idA === "8476945" ? "8478048" : "8476945");
                } else {
                  updatePlayers(idA, idA === "8477492" ? "8478402" : "8477492");
                }
              }}
            >
              Match {isGoalieA ? "with a Goalie" : "with a Skater"}
            </Button>
          </div>
        </Card>
      )}

      {/* Comparison Loading Skeleton */}
      {(!bothReady && (loadingA || loadingB)) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-96 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      )}

      {/* Comparison Sections Grid */}
      {bothReady && !positionMismatch && activeSections && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Trophy className="size-4 text-primary" />
                Current Season
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border/50">
              {activeSections.current.map((row) => (
                <ComparisonMetricRow
                  key={row.label}
                  {...row}
                  aColor={aColor}
                  bColor={bColor}
                />
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Gauge className="size-4 text-primary" />
                NHL EDGE Tracking
                <span className="ml-auto text-[0.6875rem] font-normal text-muted-foreground">
                  Badges show league percentile
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border/50">
              {activeSections.edge.map((row) => (
                <ComparisonMetricRow
                  key={row.label}
                  {...row}
                  aColor={aColor}
                  bColor={bColor}
                />
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="size-4 text-primary" />
                {isGoalieA
                  ? "Advanced & Situational Splits"
                  : "5v5 Possession & Per-60 Rates"}
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border/50">
              {activeSections.advanced.map((row) => (
                <ComparisonMetricRow
                  key={row.label}
                  {...row}
                  aColor={aColor}
                  bColor={bColor}
                />
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="size-4 text-primary" />
                {isGoalieA
                  ? "Career Totals"
                  : `Career Totals & ${NHL_REGULAR_SEASON_GAMES}-Game Pace`}
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border/50">
              {activeSections.career.map((row) => (
                <ComparisonMetricRow
                  key={row.label}
                  {...row}
                  aColor={aColor}
                  bColor={bColor}
                />
              ))}
            </CardContent>
          </Card>
        </div>
      )}
        </>
      )}
    </div>
  );
}
