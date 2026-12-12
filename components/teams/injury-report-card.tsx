"use client";

import { HeartPulse } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { EspnInjuryItem } from "@/lib/espn/nhl";
import { getTeamBarColor } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";

function formatReturnDate(iso?: string | null): string | null {
  if (!iso) return null;
  const parts = iso.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function getStatusVariant(
  status: string
): "destructive" | "warning" | "secondary" {
  const lower = status.toLowerCase();
  if (lower.includes("day")) return "warning";
  if (lower.includes("out") || lower.includes("ir") || lower.includes("inj")) {
    return "destructive";
  }
  return "secondary";
}

export function InjuryReportCard({
  title = "Injury Report",
  subtitle,
  injuries,
  teamAbbrev,
  compact = false,
}: {
  title?: string;
  subtitle?: string;
  injuries: EspnInjuryItem[];
  teamAbbrev: string;
  compact?: boolean;
}) {
  const isDark = useIsDarkTheme();
  const teamBarColor = getTeamBarColor(teamAbbrev, isDark);

  return (
    <Card className="overflow-hidden">
      <CardHeader className={compact ? "px-3.5 pt-3.5 pb-2" : "pb-2.5"}>
        <div className="flex items-center justify-between gap-2">
          <CardTitle
            className={
              compact
                ? "flex items-center gap-1.5 text-xs font-bold"
                : "flex items-center gap-2 text-sm font-bold"
            }
          >
            <HeartPulse className="size-4 text-destructive" />
            {title}
          </CardTitle>
          <Badge variant="secondary" className="text-[0.625rem] tabular-nums">
            {injuries.length} {injuries.length === 1 ? "player" : "players"}
          </Badge>
        </div>
        {subtitle && <CardDescription>{subtitle}</CardDescription>}
      </CardHeader>

      <CardContent className={compact ? "px-3.5 pb-3" : "pb-3.5"}>
        {injuries.length === 0 ? (
          <p className="py-2 text-xs text-muted-foreground">
            No reported injuries for {teamAbbrev}.
          </p>
        ) : (
          <div className="divide-y divide-border/60">
            {injuries.map((item) => {
              const estReturn = formatReturnDate(item.returnDate);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2.5 py-2 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar
                      className="size-11 shrink-0 border"
                      style={{
                        borderColor: `${teamBarColor}55`,
                        backgroundColor: `${teamBarColor}18`,
                      }}
                    >
                      <AvatarImage
                        src={item.headshot ?? undefined}
                        alt={item.playerName}
                        className="object-cover"
                      />
                      <AvatarFallback className="text-xs font-bold">
                        {teamAbbrev}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {item.playerName}
                        </span>
                        {item.position && (
                          <span className="shrink-0 text-[0.625rem] font-medium text-muted-foreground">
                            {item.position}
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[0.6875rem] text-muted-foreground">
                        {[
                          item.injuryType,
                          estReturn ? `Est. return ${estReturn}` : null,
                        ]
                          .filter(Boolean)
                          .join(" • ") ||
                          item.comment ||
                          "Injury status reported"}
                      </div>
                    </div>
                  </div>

                  <Badge
                    variant={getStatusVariant(item.status)}
                    className="shrink-0 text-[0.625rem]"
                  >
                    {item.status}
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
