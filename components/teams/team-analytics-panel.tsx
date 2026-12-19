"use client";

import { Activity, Shield, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { StatHeaderTooltip } from "@/components/ui/stat-tooltip";
import { formatPct } from "@/lib/formatters";
import type { RankedTeamMetric, TeamLeagueAnalytics } from "@/lib/nhl";
import { cn } from "@/lib/utils";

type MetricFormatter = (v: number) => string;

interface AnalyticsItemConfig {
  abbr: string;
  label: string;
  metric: RankedTeamMetric | null;
  format: MetricFormatter;
}

function fmtPctValue(v: number): string {
  // Stats REST percentages may be 0..1 (e.g. 0.514) or 0..100 (e.g. 51.4)
  const scaled = Math.abs(v) <= 1 ? v * 100 : v;
  return `${scaled.toFixed(1)}%`;
}

function fmtRate(v: number): string {
  return v.toFixed(2);
}

function fmtSignedRate(v: number): string {
  return v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2);
}

function RankTile({
  item,
  teamColor,
}: {
  item: AnalyticsItemConfig;
  teamColor: string;
}) {
  const m = item.metric;
  if (!m) return null;

  const pct =
    m.totalTeams > 1
      ? Math.round(((m.totalTeams - m.rank) / (m.totalTeams - 1)) * 100)
      : 50;
  const isTop10 = m.rank <= 10;
  const isBottom10 = m.rank >= Math.max(1, m.totalTeams - 9);

  return (
    <div className="space-y-2 rounded-xl border border-border/80 bg-muted/20 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">
          <StatHeaderTooltip abbr={item.abbr} label={item.label} />
        </span>
        <Badge
          variant={isTop10 ? "success" : isBottom10 ? "outline" : "secondary"}
          className="px-1.5 py-0 text-[0.625rem] font-bold tabular-nums"
        >
          #{m.rank} NHL
        </Badge>
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xl font-extrabold tabular-nums tracking-tight text-foreground">
          {item.format(m.value)}
        </span>
        <span className="text-[0.6875rem] tabular-nums text-muted-foreground">
          Avg {item.format(m.leagueAvg)}
        </span>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-colors duration-300")}
          style={{
            width: `${Math.max(6, pct)}%`,
            backgroundColor: isTop10 ? teamColor : undefined,
          }}
        />
      </div>
    </div>
  );
}

function AnalyticsSectionCard({
  title,
  description,
  icon,
  items,
  teamColor,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  items: AnalyticsItemConfig[];
  teamColor: string;
}) {
  const visible = items.filter((i) => i.metric != null);
  if (visible.length === 0) return null;

  return (
    <Card className="overflow-hidden">
      <div className="h-1 w-full" style={{ backgroundColor: teamColor }} />
      <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <span className="text-muted-foreground">{icon}</span>
      </CardHeader>
      <Separator />
      <CardContent className="grid grid-cols-1 gap-3 pt-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((item) => (
          <RankTile key={item.abbr} item={item} teamColor={teamColor} />
        ))}
      </CardContent>
    </Card>
  );
}

export function TeamAnalyticsPanel({
  analytics,
  teamColor,
}: {
  analytics: TeamLeagueAnalytics | null;
  teamColor: string;
}) {
  if (!analytics) return null;

  const possessionItems: AnalyticsItemConfig[] = [
    {
      abbr: "SAT%",
      label: "SAT% (5v5)",
      metric: analytics.satPct,
      format: fmtPctValue,
    },
    {
      abbr: "USAT%",
      label: "USAT% (5v5)",
      metric: analytics.usatPct,
      format: fmtPctValue,
    },
    {
      abbr: "GF/GP",
      label: "5v5 GF%",
      metric: analytics.goalsForPct5v5,
      format: fmtPctValue,
    },
    {
      abbr: "S%",
      label: "5v5 Sh%",
      metric: analytics.shootingPct5v5,
      format: (v) => (Math.abs(v) <= 1 ? formatPct(v) : `${v.toFixed(1)}%`),
    },
    {
      abbr: "SV%",
      label: "5v5 Sv%",
      metric: analytics.savePct5v5,
      format: (v) =>
        Math.abs(v) <= 1 ? `.${Math.round(v * 1000)}` : `${v.toFixed(1)}%`,
    },
  ];

  const specialTeamsItems: AnalyticsItemConfig[] = [
    {
      abbr: "PP%",
      label: "Power Play %",
      metric: analytics.ppPct,
      format: fmtPctValue,
    },
    {
      abbr: "PK%",
      label: "Penalty Kill %",
      metric: analytics.pkPct,
      format: fmtPctValue,
    },
    {
      abbr: "FO%",
      label: "Faceoff Win %",
      metric: analytics.faceoffWinPct,
      format: fmtPctValue,
    },
    {
      abbr: "Net Pen/60",
      label: "Net Pen/60",
      metric: analytics.netPenaltiesPer60,
      format: fmtSignedRate,
    },
  ];

  const rateItems: AnalyticsItemConfig[] = [
    {
      abbr: "GF/GP",
      label: "Goals For / GP",
      metric: analytics.goalsForPerGame,
      format: fmtRate,
    },
    {
      abbr: "GA/GP",
      label: "Goals Against / GP",
      metric: analytics.goalsAgainstPerGame,
      format: fmtRate,
    },
    {
      abbr: "SF/GP",
      label: "Shots For / GP",
      metric: analytics.shotsForPerGame,
      format: fmtRate,
    },
    {
      abbr: "SA/GP",
      label: "Shots Against / GP",
      metric: analytics.shotsAgainstPerGame,
      format: fmtRate,
    },
    {
      abbr: "H/60",
      label: "Hits / GP",
      metric: analytics.hitsPerGame,
      format: fmtRate,
    },
    {
      abbr: "B/60",
      label: "Blocks / GP",
      metric: analytics.blockedShotsPerGame,
      format: fmtRate,
    },
  ];

  return (
    <div className="space-y-5">
      <AnalyticsSectionCard
        title="5v5 Possession &amp; Shot Share"
        description="Official NHL Stats REST team possession ranks vs. all 32 clubs"
        icon={<Activity className="size-4" />}
        items={possessionItems}
        teamColor={teamColor}
      />
      <AnalyticsSectionCard
        title="Special Teams &amp; Discipline"
        description="Power play, penalty kill, faceoffs, and net penalty differential"
        icon={<Shield className="size-4" />}
        items={specialTeamsItems}
        teamColor={teamColor}
      />
      <AnalyticsSectionCard
        title="Scoring, Shots &amp; Physicality"
        description="Per-game offensive generation, shot suppression, and real-time rates"
        icon={<Target className="size-4" />}
        items={rateItems}
        teamColor={teamColor}
      />
    </div>
  );
}
