"use client";

import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatPeriodLabel } from "@/lib/gameStatus";
import type {
  NhlPenaltyItem,
  NhlPenaltyPeriodBlock,
  NhlPenaltyPlayerRef,
} from "@/lib/nhl";
import { getTeamBarColor, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";

function formatPeriodHeading(
  block: NhlPenaltyPeriodBlock,
  idx: number
): string {
  return formatPeriodLabel(block.periodDescriptor, idx + 1, "long");
}

function formatPlayerRef(ref?: NhlPenaltyPlayerRef): string {
  if (!ref) return "";
  const name = `${ref.firstName?.default ?? ""} ${ref.lastName?.default ?? ""}`.trim();
  if (!name) return "";
  return ref.sweaterNumber != null ? `${name} (#${ref.sweaterNumber})` : name;
}

function formatInfraction(raw?: string): string {
  if (!raw) return "Penalty";
  return raw
    .replaceAll("-", " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getPenaltyTeamAbbrev(item: NhlPenaltyItem): string {
  if (!item.teamAbbrev) return "";
  if (typeof item.teamAbbrev === "string") return item.teamAbbrev.toUpperCase();
  return (item.teamAbbrev.default ?? "").toUpperCase();
}

export function PenaltiesSummary({
  penalties = [],
}: {
  penalties?: NhlPenaltyPeriodBlock[];
}) {
  const isDark = useIsDarkTheme();
  const nonEmpty = penalties.filter((p) => (p.penalties?.length ?? 0) > 0);
  if (nonEmpty.length === 0) return null;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-bold">Penalties</CardTitle>
      </CardHeader>
      <Separator />
      <CardContent className="p-0">
        {nonEmpty.map((block, idx) => {
          const heading = formatPeriodHeading(block, idx);
          const list = block.penalties ?? [];

          return (
            <div key={`${heading}-${idx}`}>
              <div className="flex items-center justify-between border-y border-border/60 bg-muted/25 px-4 py-2 first:border-t-0">
                <h4 className="text-[0.6875rem] font-bold uppercase tracking-wider text-muted-foreground">
                  {heading}
                </h4>
                <span className="text-[0.6875rem] font-medium tabular-nums text-muted-foreground">
                  {list.length} {list.length === 1 ? "penalty" : "penalties"}
                </span>
              </div>

              <div className="divide-y divide-border/50">
                {list.map((p, pIdx) => {
                  const abbrev = getPenaltyTeamAbbrev(p);
                  const brandColor = getTeamBarColor(
                    abbrev,
                    isDark,
                    "#525252"
                  );
                  const logo = abbrev
                    ? getTeamLogoUrl(abbrev, isDark ? "dark" : "light")
                    : undefined;
                  const committer =
                    formatPlayerRef(p.committedByPlayer) ||
                    p.servedBy?.default ||
                    abbrev;
                  const drawn = formatPlayerRef(p.drawnBy);
                  const mins = p.duration ? `${p.duration}m` : null;
                  const infraction = formatInfraction(p.descKey);

                  return (
                    <div
                      key={`${p.timeInPeriod}-${pIdx}`}
                      style={{
                        backgroundImage: `linear-gradient(90deg, ${brandColor}1c 0%, transparent 50%)`,
                      }}
                      className="flex items-center gap-3 px-4 py-2.5 text-xs"
                    >
                      <div className="w-12 shrink-0 tabular-nums">
                        <div className="font-bold text-foreground">
                          {p.timeInPeriod ?? "—"}
                        </div>
                        <div className="text-[0.625rem] font-bold uppercase tracking-wider text-muted-foreground">
                          {abbrev || "NHL"}
                        </div>
                      </div>

                      {abbrev && logo && (
                        <Image
                          unoptimized
                          src={logo}
                          alt={abbrev}
                          width={20}
                          height={20}
                          className="size-5 shrink-0 object-contain"
                        />
                      )}

                      <div className="min-w-0 flex-1 leading-snug text-foreground">
                        <span className="font-bold">{committer}</span>{" "}
                        <span className="text-muted-foreground">for</span>{" "}
                        <span className="font-semibold">{infraction}</span>
                        {drawn && (
                          <span className="text-muted-foreground">
                            {" "}
                            vs. {drawn}
                          </span>
                        )}
                      </div>

                      {mins && (
                        <Badge
                          variant="outline"
                          className="shrink-0 font-bold tabular-nums"
                          style={{
                            borderColor: `${brandColor}55`,
                            backgroundColor: `${brandColor}1a`,
                          }}
                        >
                          {mins}
                        </Badge>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
