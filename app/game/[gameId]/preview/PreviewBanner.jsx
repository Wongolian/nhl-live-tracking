"use client";

import { Avatar, Card, Chip } from "@heroui/react";
import LocalDateTime from "../../../components/common/LocalDateTime";
import { getTeamLogoUrl, getTeamPrimaryColor } from "../../../lib/teams";
import { useIsDarkTheme } from "../../../lib/useThemeState";

const TIME_OPTIONS = {
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
};

const DATE_OPTIONS = {
  month: "numeric",
  day: "numeric",
  year: "numeric",
};

export default function PreviewBanner({ landing, awayTeam, homeTeam }) {
  const isDark = useIsDarkTheme();
  const awayColor = getTeamPrimaryColor(awayTeam?.abbrev) || "#1e3a8a";
  const homeColor = getTeamPrimaryColor(homeTeam?.abbrev) || "#991b1b";
  const awayLogo =
    getTeamLogoUrl(awayTeam?.abbrev, isDark ? "dark" : "light") ||
    awayTeam?.logo;
  const homeLogo =
    getTeamLogoUrl(homeTeam?.abbrev, isDark ? "dark" : "light") ||
    homeTeam?.logo;

  const networks = [
    ...new Set(
      (landing?.tvBroadcasts ?? []).map((b) => b.network).filter(Boolean)
    ),
  ];

  const startTimeUTC = landing?.startTimeUTC;

  return (
    <Card className="overflow-hidden p-0">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center">
        {/* Away Team */}
        <div
          className="relative flex items-center gap-3.5 px-4 py-4 md:py-5"
          style={{
            background: `linear-gradient(110deg, ${awayColor}24 0%, transparent 72%)`,
          }}
        >
          <Avatar size="lg" className="size-12 sm:size-14 shrink-0 bg-surface">
            <Avatar.Image src={awayLogo} alt={awayTeam?.abbrev} />
            <Avatar.Fallback className="font-bold">
              {awayTeam?.abbrev}
            </Avatar.Fallback>
          </Avatar>
          <div className="min-w-0">
            <div className="text-xs text-muted">
              {awayTeam?.placeName?.default}
            </div>
            <div className="truncate text-base sm:text-lg font-bold tracking-tight text-foreground">
              {awayTeam?.commonName?.default ?? awayTeam?.abbrev}
            </div>
            <div className="text-xs font-medium tabular-nums text-muted">
              {awayTeam?.record ?? ""}
            </div>
          </div>
        </div>

        {/* Center Time & Date */}
        <div className="flex flex-col items-center justify-center border-y md:border-y-0 md:border-x border-separator bg-surface-secondary px-5 py-3 text-center">
          <LocalDateTime
            iso={startTimeUTC}
            options={TIME_OPTIONS}
            fallback="TBD"
            className="text-xs sm:text-sm font-bold tabular-nums text-foreground"
          />
          {startTimeUTC && (
            <LocalDateTime
              iso={startTimeUTC}
              options={DATE_OPTIONS}
              fallback=""
              className="text-xs tabular-nums text-muted"
            />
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
            background: `linear-gradient(250deg, ${homeColor}24 0%, transparent 72%)`,
          }}
        >
          <div className="min-w-0">
            <div className="text-xs text-muted">
              {homeTeam?.placeName?.default}
            </div>
            <div className="truncate text-base sm:text-lg font-bold tracking-tight text-foreground">
              {homeTeam?.commonName?.default ?? homeTeam?.abbrev}
            </div>
            <div className="text-xs font-medium tabular-nums text-muted">
              {homeTeam?.record ?? ""}
            </div>
          </div>
          <Avatar size="lg" className="size-12 sm:size-14 shrink-0 bg-surface">
            <Avatar.Image src={homeLogo} alt={homeTeam?.abbrev} />
            <Avatar.Fallback className="font-bold">
              {homeTeam?.abbrev}
            </Avatar.Fallback>
          </Avatar>
        </div>
      </div>
    </Card>
  );
}
