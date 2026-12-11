"use client";

import { Card, Chip, ScrollShadow } from "@heroui/react";
import { getTeamPrimaryColor } from "../../lib/teams";

function formatSavePct(goalie) {
  const sa = goalie?.shotsAgainst ?? 0;
  if (!sa || goalie?.savePctg == null) return "—";
  if (goalie.savePctg >= 1) return "1.000";
  return `.${Math.round(goalie.savePctg * 1000)
    .toString()
    .padStart(3, "0")}`;
}

export default function GoalieStatsTable({
  title,
  goalies = [],
  teamAbbrev,
}) {
  const brandColor = getTeamPrimaryColor(teamAbbrev, "#525252");

  return (
    <Card
      style={{
        backgroundImage: `linear-gradient(180deg, ${brandColor}14 0%, transparent 72px)`,
      }}
      className="min-w-0 gap-2 overflow-hidden border border-border p-3 sm:p-3.5"
    >
      <Card.Header>
        <Card.Title className="text-xs font-semibold text-foreground">
          {title}
        </Card.Title>
      </Card.Header>
      <Card.Content className="min-w-0">
        {goalies.length === 0 ? (
          <p className="text-xs text-muted">No goalie stats recorded.</p>
        ) : (
          <ScrollShadow orientation="horizontal" className="w-full">
            <table className="w-full text-xs tabular-nums whitespace-nowrap">
            <thead>
              <tr className="border-b border-separator text-[11px] text-muted">
                <th className="py-1.5 pr-2 text-left font-medium">#</th>
                <th className="py-1.5 pr-2 text-left font-medium">Goalie</th>
                <th className="py-1.5 px-1.5 text-right font-medium">SA</th>
                <th className="py-1.5 px-1.5 text-right font-medium">SV</th>
                <th className="py-1.5 px-1.5 text-right font-medium">GA</th>
                <th className="py-1.5 px-1.5 text-right font-medium">EV GA</th>
                <th className="py-1.5 px-1.5 text-right font-medium">PP GA</th>
                <th className="py-1.5 px-1.5 text-right font-medium">SH GA</th>
                <th className="py-1.5 px-1.5 text-right font-medium">SV%</th>
                <th className="py-1.5 pl-1.5 text-right font-medium">TOI</th>
              </tr>
            </thead>
            <tbody>
              {goalies.map((g) => (
                <tr
                  key={g.playerId}
                  className="border-b border-separator last:border-b-0"
                >
                  <td className="py-1.5 pr-2 text-left text-muted">
                    {g.sweaterNumber ?? "—"}
                  </td>
                  <td className="py-1.5 pr-2 text-left font-medium whitespace-nowrap text-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <span>{g.name?.default}</span>
                      {g.decision && (
                        <Chip
                          size="sm"
                          color={g.decision === "W" ? "success" : "default"}
                          variant="soft"
                        >
                          {g.decision}
                        </Chip>
                      )}
                    </span>
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-foreground">
                    {g.shotsAgainst ?? 0}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-foreground">
                    {g.saves ?? 0}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-foreground">
                    {g.goalsAgainst ?? 0}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-muted">
                    {g.evenStrengthGoalsAgainst ?? 0}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-muted">
                    {g.powerPlayGoalsAgainst ?? 0}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-muted">
                    {g.shorthandedGoalsAgainst ?? 0}
                  </td>
                  <td className="py-1.5 px-1.5 text-right font-semibold text-foreground">
                    {formatSavePct(g)}
                  </td>
                  <td className="py-1.5 pl-1.5 text-right text-muted">
                    {g.toi ?? "00:00"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </ScrollShadow>
        )}
      </Card.Content>
    </Card>
  );
}
