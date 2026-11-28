"use client";

import { useEffect, useState } from "react";
import { Avatar, Chip } from "@heroui/react";
import { getTeamPrimaryColor } from "../../../lib/teamColors";

function formatLocalDateAndTime(startTimeUTC) {
  if (!startTimeUTC) return { time: "TBD", date: "" };
  const d = new Date(startTimeUTC);
  if (Number.isNaN(d.getTime())) return { time: "TBD", date: "" };

  const time = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(d);

  const date = new Intl.DateTimeFormat(undefined, {
    month: "numeric",
    day: "numeric",
    year: "numeric",
  }).format(d);

  return { time, date };
}

export default function PreviewBanner({ landing, awayTeam, homeTeam }) {
  const [scheduleInfo, setScheduleInfo] = useState(() =>
    formatLocalDateAndTime(landing?.startTimeUTC)
  );

  useEffect(() => {
    setScheduleInfo(formatLocalDateAndTime(landing?.startTimeUTC));
  }, [landing?.startTimeUTC]);

  const awayColor = getTeamPrimaryColor(awayTeam?.abbrev) || "#1e3a8a";
  const homeColor = getTeamPrimaryColor(homeTeam?.abbrev) || "#991b1b";

  const networks = [
    ...new Set((landing?.tvBroadcasts ?? []).map((b) => b.network).filter(Boolean)),
  ];

  return (
    <section className="overflow-hidden rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center">
        {/* Away Team */}
        <div
          className="relative flex items-center gap-3.5 px-4 py-4 md:py-5"
          style={{
            background: `linear-gradient(110deg, ${awayColor}26 0%, transparent 72%)`,
          }}
        >
          <Avatar className="size-12 sm:size-14 shrink-0 bg-white dark:bg-neutral-800 ring-1 ring-neutral-200 dark:ring-neutral-700">
            <Avatar.Image src={awayTeam?.logo} alt={awayTeam?.abbrev} />
            <Avatar.Fallback className="font-bold">{awayTeam?.abbrev}</Avatar.Fallback>
          </Avatar>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              {awayTeam?.placeName?.default}
            </div>
            <div className="text-base sm:text-lg font-extrabold tracking-tight truncate">
              {awayTeam?.commonName?.default ?? awayTeam?.abbrev}
            </div>
            <div className="text-xs font-semibold tabular-nums text-neutral-600 dark:text-neutral-300">
              {awayTeam?.record ?? ""}
            </div>
          </div>
        </div>

        {/* Center Time & Date */}
        <div className="flex flex-col items-center justify-center px-5 py-2.5 border-y md:border-y-0 md:border-x border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/50 text-center">
          <span className="text-xs sm:text-sm font-extrabold tabular-nums text-neutral-900 dark:text-white">
            {scheduleInfo.time}
          </span>
          {scheduleInfo.date && (
            <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              {scheduleInfo.date}
            </span>
          )}
          {networks.length > 0 && (
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1">
              {networks.map((net) => (
                <Chip key={net} size="sm" variant="soft">
                  {net}
                </Chip>
              ))}
            </div>
          )}
        </div>

        {/* Home Team */}
        <div
          className="relative flex items-center justify-end gap-3.5 px-4 py-4 md:py-5 text-right"
          style={{
            background: `linear-gradient(250deg, ${homeColor}26 0%, transparent 72%)`,
          }}
        >
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              {homeTeam?.placeName?.default}
            </div>
            <div className="text-base sm:text-lg font-extrabold tracking-tight truncate">
              {homeTeam?.commonName?.default ?? homeTeam?.abbrev}
            </div>
            <div className="text-xs font-semibold tabular-nums text-neutral-600 dark:text-neutral-300">
              {homeTeam?.record ?? ""}
            </div>
          </div>
          <Avatar className="size-12 sm:size-14 shrink-0 bg-white dark:bg-neutral-800 ring-1 ring-neutral-200 dark:ring-neutral-700">
            <Avatar.Image src={homeTeam?.logo} alt={homeTeam?.abbrev} />
            <Avatar.Fallback className="font-bold">{homeTeam?.abbrev}</Avatar.Fallback>
          </Avatar>
        </div>
      </div>
    </section>
  );
}