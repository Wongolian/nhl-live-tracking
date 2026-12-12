"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { formatPeriodLabel } from "@/lib/gameStatus";
import type {
  NhlPenaltyItem,
  NhlPenaltyPeriodBlock,
  NhlPenaltyPlayerRef,
} from "@/lib/nhl";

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
  const nonEmpty = penalties.filter((p) => (p.penalties?.length ?? 0) > 0);
  if (nonEmpty.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-bold">Penalties</CardTitle>
      </CardHeader>
      <Separator />
      <CardContent className="space-y-5 pt-4">
        {nonEmpty.map((block, idx) => {
          const heading = formatPeriodHeading(block, idx);
          const list = block.penalties ?? [];

          return (
            <div key={`${heading}-${idx}`} className="space-y-2">
              <h4 className="text-xs font-bold tracking-tight text-foreground">
                {heading}
              </h4>

              <div className="overflow-hidden rounded-xl border border-border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead className="w-12 pl-3">Team</TableHead>
                      <TableHead className="w-16">Time</TableHead>
                      <TableHead className="pr-3">Penalty</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {list.map((p, pIdx) => {
                      const abbrev = getPenaltyTeamAbbrev(p);
                      const committer =
                        formatPlayerRef(p.committedByPlayer) ||
                        p.servedBy?.default ||
                        abbrev;
                      const drawn = formatPlayerRef(p.drawnBy);
                      const mins = p.duration ? `${p.duration} minutes` : "";
                      const infraction = formatInfraction(p.descKey);

                      return (
                        <TableRow key={`${p.timeInPeriod}-${pIdx}`}>
                          <TableCell className="pl-3">
                            {abbrev ? (
                              <TeamLogoBadge
                                abbrev={abbrev}
                                size="xs"
                                alt={abbrev}
                              />
                            ) : (
                              <span className="font-bold">—</span>
                            )}
                          </TableCell>
                          <TableCell className="font-medium text-muted-foreground">
                            {p.timeInPeriod ?? "—"}
                          </TableCell>
                          <TableCell className="whitespace-normal pr-3 text-xs leading-snug text-foreground">
                            <span className="font-semibold">{committer}</span>
                            {mins ? ` ${mins}` : ""} for{" "}
                            <span className="font-medium">{infraction}</span>
                            {drawn ? (
                              <span className="text-muted-foreground">
                                {" "}
                                against {drawn}
                              </span>
                            ) : null}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
