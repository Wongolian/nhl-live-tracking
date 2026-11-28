"use client";

import { Avatar } from "@heroui/react";
import {
  getTeamByAbbrev,
  getTeamLogoUrl,
  getTeamPrimaryColor,
} from "../../lib/teams";
import GoalClipEmbed from "./GoalClipEmbed";

function getPeriodHeading(periodBlock, fallbackIndex) {
  const type = periodBlock?.periodDescriptor?.periodType;
  if (type === "SO") return "SHOOTOUT";
  if (type === "OT") return "OVERTIME";

  const num = periodBlock?.periodDescriptor?.number ?? fallbackIndex + 1;
  if (num === 1) return "1ST PERIOD";
  if (num === 2) return "2ND PERIOD";
  if (num === 3) return "3RD PERIOD";
  return `PERIOD ${num}`;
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
    <aside className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-950/40 p-3.5 space-y-3">
      <div className="flex items-center justify-between border-b border-neutral-200/80 dark:border-neutral-800 pb-2">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-700 dark:text-neutral-200">
          Scoring Summary
        </h3>
        <span className="text-[11px] text-neutral-400">
          {awayTeam?.abbrev} @ {homeTeam?.abbrev}
        </span>
      </div>

      {periods.length === 0 ? (
        <p className="py-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
          No goals scored yet.
        </p>
      ) : (
        <div className="space-y-3">
          {periods.map((block, idx) => {
            const heading = getPeriodHeading(block, idx);
            const goals = block.goals ?? [];

            return (
              <div key={`${heading}-${idx}`} className="space-y-1.5">
                <div className="flex items-center justify-between px-1 text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                  <span>{heading}</span>
                  <span>
                    {goals.length} {goals.length === 1 ? "goal" : "goals"}
                  </span>
                </div>

                {goals.length === 0 ? (
                  <div className="rounded-lg border border-neutral-200/70 dark:border-neutral-800/80 bg-white dark:bg-neutral-900 px-3 py-2 text-[11px] text-neutral-400">
                    No goals in this period
                  </div>
                ) : (
                  <div className="space-y-1.5">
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
                        <div
                          key={g.eventId ?? `${heading}-${gIdx}`}
                          style={{
                            borderLeftColor: brandColor,
                            background: `linear-gradient(90deg, ${brandColor}14 0%, transparent 55%)`,
                          }}
                          className="flex items-start gap-2.5 rounded-lg border border-neutral-200/80 dark:border-neutral-800 border-l-4 bg-white dark:bg-neutral-900 p-2.5 text-xs transition-colors"
                        >
                          <Avatar className="size-8 shrink-0 bg-neutral-100 dark:bg-neutral-800 ring-1 ring-neutral-200 dark:ring-neutral-700 mt-0.5">
                            <Avatar.Image
                              src={headshot || logo}
                              alt={scorerName}
                            />
                            <Avatar.Fallback className="text-[10px] font-bold">
                              {teamCode}
                            </Avatar.Fallback>
                          </Avatar>

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              {logo && (
                                <img
                                  src={logo}
                                  alt={teamCode}
                                  className="size-3.5 object-contain shrink-0"
                                />
                              )}
                              <span
                                style={{ color: brandColor }}
                                className="text-[10px] font-extrabold uppercase tracking-wide shrink-0"
                              >
                                {teamMeta?.abbrev ?? teamCode}
                              </span>
                              <span className="font-bold text-neutral-900 dark:text-neutral-100 truncate">
                                {scorerName}
                                {goalCount}
                              </span>
                            </div>

                            <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                              {assistsList.length > 0
                                ? `Assists: ${assistsList.join(", ")}`
                                : "Unassisted"}
                            </div>

                            <div className="flex items-center gap-1.5 text-[10px] font-semibold tabular-nums text-neutral-500 dark:text-neutral-400">
                              <span>
                                {awayTeam?.abbrev} {awayScore}–{homeScore}{" "}
                                {homeTeam?.abbrev}
                              </span>
                              {timeLabel && (
                                <>
                                  <span>•</span>
                                  <span>{timeLabel}</span>
                                </>
                              )}
                            </div>

                            <GoalClipEmbed goal={g} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}