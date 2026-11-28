"use client";

import { useState } from "react";
import { Avatar, Accordion, Chip } from "@heroui/react";
import { getTeamPrimaryColor } from "../../lib/teamColors";
import GoalHighlightEmbed from "./GoalHighlightEmbed";

export default function ScoringInfo({ goalInfo }) {
  const [isOpen, setIsOpen] = useState(false);

  const assistsText =
    goalInfo.assists && goalInfo.assists.length > 0
      ? `Assists: ${goalInfo.assists
          .map((a) => `${a.name?.default ?? "Unknown"} (${a.assistsToDate})`)
          .join(", ")}`
      : "Unassisted";

  const teamBgColor = getTeamPrimaryColor(goalInfo.teamAbbrev);
  const itemId = String(
    goalInfo.highlightClip ?? `${goalInfo.period}-${goalInfo.timeInPeriod}`
  );

  const strengthLabel = goalInfo.strength?.toUpperCase();
  const isEmptyNet = goalInfo.goalModifier === "empty-net";

  return (
    <Accordion
      expandedKeys={isOpen ? new Set([itemId]) : new Set()}
      onExpandedChange={(keys) => {
        const expanded =
          keys === "all" || (keys instanceof Set && keys.has(itemId));
        setIsOpen(expanded);
      }}
      className="rounded-md bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800"
    >
      <Accordion.Item id={itemId}>
        <Accordion.Heading>
          <Accordion.Trigger className="py-1.5 px-2">
            <div className="flex items-center gap-2.5 text-left w-full min-w-0">
              <Avatar
                style={{ backgroundColor: teamBgColor }}
                className="size-9 sm:size-10 shrink-0"
              >
                <Avatar.Image
                  src={goalInfo.mugshot}
                  alt={goalInfo?.name?.default ?? "Player"}
                />
                <Avatar.Fallback className="text-[10px] font-semibold text-white">
                  {goalInfo.teamAbbrev ?? "NHL"}
                </Avatar.Fallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs sm:text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                    {goalInfo?.name?.default ?? "Unknown"} (
                    {goalInfo.goalsToDate})
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {strengthLabel && strengthLabel !== "EV" && (
                      <Chip
                        size="sm"
                        color={strengthLabel === "PP" ? "accent" : "warning"}
                        variant="soft"
                      >
                        {strengthLabel}
                      </Chip>
                    )}
                    {isEmptyNet && (
                      <Chip size="sm" variant="soft">
                        EN
                      </Chip>
                    )}
                  </div>
                </div>
                <div className="text-[11px] text-neutral-600 dark:text-neutral-400 truncate">
                  {assistsText}
                </div>
                <div className="text-[11px] text-neutral-500 tabular-nums">
                  {goalInfo.teamAbbrev} ({goalInfo.awayScore}–
                  {goalInfo.homeScore}) • {goalInfo.timeInPeriod}
                </div>
              </div>
            </div>
            <Accordion.Indicator />
          </Accordion.Trigger>
        </Accordion.Heading>
        <Accordion.Panel>
          <Accordion.Body className="space-y-2 pt-1.5 px-2 pb-2.5">
            <GoalHighlightEmbed
              highlightClip={goalInfo.highlightClip}
              scorerName={goalInfo?.name?.default}
              isOpen={isOpen}
            />
          </Accordion.Body>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}