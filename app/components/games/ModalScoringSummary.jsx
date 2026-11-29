"use client";

import Image from "next/image";
import { Avatar, Chip, Separator, Surface } from "@heroui/react";
import {
  getTeamByAbbrev,
  getTeamLogoUrl,
  getTeamPrimaryColor,
} from "../../lib/teams";
import GoalClipEmbed from "./GoalClipEmbed";

function getPeriodHeading(periodBlock, fallbackIndex) {
  const type = periodBlock?.periodDescriptor?.periodType;
  if (type === "SO") return "Shootout";
  if (type === "OT") return "Overtime";

  const num = periodBlock?.periodDescriptor?.number ?? fallbackIndex + 1;
  if (num === 1) return "1st period";
  if (num === 2) return "2nd period";
  if (num === 3) return "3rd period";
  return `Period ${num}`;
}

function groupFallbackGoals(goals = []) {
  const map = new Map();
  for (const g of goals) {
    const pType = g.periodDescriptor?.periodType;
    const pNum = g.periodDescriptor?.number ?? g.period ?? 1;
    const key = pType === "SO" || pType === "OT" ? pType : `P-${pNum}`;
    if (!map.has(key)) {
      map.set(key, {
        periodDescriptor: {
          number: pNum,
          periodType: pType ?? (pNum === 4 ? "OT" : pNum === 5 ? "SO" : "REG"),
        },
        goals: [],
      });
    }
    map.get(key).goals.push(g);
  }
  return Array.from(map.values());
}

export default function ModalScoringSummary({
  landing,
  fallbackGoals = [],
  awayTeam,
  homeTeam,
}) {
  const periods =
    landing?.summary?.scoring?.length > 0
      ? landing.summary.scoring
      : groupFallbackGoals(fallbackGoals);

  return (
    <Surface
      variant="secondary"
      className="space-y-3 rounded-2xl border border-border p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">
          Scoring summary
        </h3>
        <span className="text-xs text-muted">
          {awayTeam?.abbrev} @ {homeTeam?.abbrev}
        </span>
      </div>

      <Separator variant="secondary" />

      {periods.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted">
          No goals scored yet.
        </p>
      ) : (
        <div className="space-y-3.5">
          {periods.map((block, idx) => {
            const heading = getPeriodHeading(block, idx);
            const goals = block.goals ?? [];

            return (
              <div key={`${heading}-${idx}`} className="space-y-2">
                <div className="flex items-center justify-between px-0.5 text-xs font-medium text-muted">
                  <span>{heading}</span>
                  <span className="tabular-nums">
                    {goals.length} {goals.length === 1 ? "goal" : "goals"}
                  </span>
                </div>

                {goals.length === 0 ? (
                  <Surface
                    variant="default"
                    className="rounded-xl border border-border px-3 py-2 text-xs text-muted"
                  >
                    No goals in this period
                  </Surface>
                ) : (
                  <div className="space-y-2">
                    {goals.map((g, gIdx) => {
                      const teamCode = String(
                        g.teamAbbrev?.default ?? g.teamAbbrev ?? ""
                      ).toUpperCase();
                      const teamMeta = getTeamByAbbrev(teamCode);
                      const brandColor = getTeamPrimaryColor(
                        teamCode,
                        "#525252"
                      );

                      const scorerName =
                        g.name?.default ??
                        (g.firstName?.default
                          ? `${g.firstName?.default ?? ""} ${
                              g.lastName?.default ?? ""
                            }`.trim()
                          : g.scorer?.default ?? "Goal");
                      const goalCount =
                        g.goalsToDate != null ? ` (${g.goalsToDate})` : "";
                      const assistsList = (g.assists ?? [])
                        .map((a) => {
                          const label = a.name?.default ?? a.playerName?.default;
                          if (!label) return null;
                          return a.assistsToDate != null
                            ? `${label} (${a.assistsToDate})`
                            : label;
                        })
                        .filter(Boolean);

                      const awayScore = g.awayScore ?? awayTeam?.score ?? 0;
                      const homeScore = g.homeScore ?? homeTeam?.score ?? 0;
                      const timeLabel = g.timeInPeriod ?? "";
                      const headshot = g.headshot ?? g.playerHeadshot ?? "";
                      const logo =
                        getTeamLogoUrl(teamCode, "light") ||
                        (teamCode === awayTeam?.abbrev
                          ? awayTeam?.logo
                          : homeTeam?.logo);

                      return (
                        <Surface
                          key={g.eventId ?? `${heading}-${gIdx}`}
                          variant="default"
                          style={{
                            borderLeftColor: brandColor,
                            backgroundImage: `linear-gradient(90deg, ${brandColor}14 0%, transparent 55%)`,
                          }}
                          className="flex items-start gap-2.5 rounded-xl border border-border border-l-4 p-2.5 text-xs"
                        >
                          <Avatar
                            size="sm"
                            className="mt-0.5 shrink-0 bg-surface-secondary"
                          >
                            <Avatar.Image
                              src={headshot || logo}
                              alt={scorerName}
                              loading="lazy"
                            />
                            <Avatar.Fallback className="text-[10px] font-semibold">
                              {teamCode}
                            </Avatar.Fallback>
                          </Avatar>

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              {logo && (
                                <Image
                                  src={logo}
                                  alt={teamCode}
                                  width={14}
                                  height={14}
                                  unoptimized
                                  className="size-3.5 shrink-0 object-contain"
                                />
                              )}
                              <Chip size="sm" variant="soft" className="shrink-0">
                                {teamMeta?.abbrev ?? teamCode}
                              </Chip>
                              <span className="truncate font-semibold text-foreground">
                                {scorerName}
                                {goalCount}
                              </span>
                            </div>

                            <div className="truncate text-xs text-muted">
                              {assistsList.length > 0
                                ? `Assists: ${assistsList.join(", ")}`
                                : "Unassisted"}
                            </div>

                            <div className="flex items-center gap-1.5 text-[11px] font-medium tabular-nums text-muted">
                              <span>
                                {awayTeam?.abbrev} {awayScore}–{homeScore}{" "}
                                {homeTeam?.abbrev}
                              </span>
                              {timeLabel && (
                                <>
                                  <span aria-hidden="true">•</span>
                                  <span>{timeLabel}</span>
                                </>
                              )}
                            </div>

                            <GoalClipEmbed goal={g} />
                          </div>
                        </Surface>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Surface>
  );
}
