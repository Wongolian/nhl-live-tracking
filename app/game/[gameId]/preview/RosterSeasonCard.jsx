"use client";

import { useMemo, useState } from "react";
import { Card, ScrollShadow, Tabs } from "@heroui/react";

function formatPlusMinus(val) {
  const n = Number(val ?? 0);
  if (n > 0) return `+${n}`;
  return String(n);
}

function parseToiSeconds(toi) {
  if (!toi || typeof toi !== "string") return 0;
  const [min, sec] = toi.split(":").map(Number);
  if (Number.isNaN(min) || Number.isNaN(sec)) return 0;
  return min * 60 + sec;
}

const STAT_COLUMNS = [
  { key: "gamesPlayed", label: "GP" },
  { key: "goals", label: "G" },
  { key: "assists", label: "A" },
  { key: "points", label: "P" },
  { key: "plusMinus", label: "+/-" },
  { key: "pim", label: "PIM" },
  { key: "powerPlayGoals", label: "PPG" },
  { key: "gameWinningGoals", label: "GWG" },
  { key: "shots", label: "S" },
  { key: "blockedShots", label: "BLK" },
  { key: "hits", label: "HITS" },
  { key: "avgTimeOnIce", label: "TOI/GP" },
];

function getStatValue(player, key) {
  if (key === "avgTimeOnIce") return parseToiSeconds(player.avgTimeOnIce);
  return Number(player?.[key] ?? 0);
}

function RosterTable({ skaters }) {
  const [sortKey, setSortKey] = useState("points");
  const [sortDir, setSortDir] = useState("desc");

  const sortedSkaters = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return [...skaters].sort((a, b) => {
      const diff = getStatValue(a, sortKey) - getStatValue(b, sortKey);
      if (diff !== 0) return diff * dir;
      return (b.points ?? 0) - (a.points ?? 0);
    });
  }, [skaters, sortKey, sortDir]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  return (
    <ScrollShadow orientation="horizontal" className="w-full">
      <table className="w-full text-xs tabular-nums whitespace-nowrap">
        <thead>
          <tr className="border-b border-separator text-[11px] text-muted">
            <th className="py-1.5 pr-2 text-left font-medium">#</th>
            <th className="py-1.5 pr-2 text-left font-medium">Player</th>
            <th className="py-1.5 px-1 text-center font-medium">POS</th>
            {STAT_COLUMNS.map((col, idx) => {
              const isActive = sortKey === col.key;
              return (
                <th
                  key={col.key}
                  aria-sort={
                    isActive
                      ? sortDir === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                  className={
                    idx === STAT_COLUMNS.length - 1
                      ? "py-1.5 pl-1 text-right font-medium"
                      : "py-1.5 px-1 text-right font-medium"
                  }
                >
                  <button
                    type="button"
                    onClick={() => handleSort(col.key)}
                    className={
                      isActive
                        ? "inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                        : "inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    }
                  >
                    <span>{col.label}</span>
                    {isActive && (
                      <span aria-hidden="true" className="text-[10px]">
                        {sortDir === "desc" ? "↓" : "↑"}
                      </span>
                    )}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sortedSkaters.map((p) => (
            <tr
              key={p.playerId}
              className="border-b border-separator last:border-b-0"
            >
              <td className="py-1.5 pr-2 text-muted">{p.sweaterNumber}</td>
              <td className="py-1.5 pr-2 font-medium whitespace-nowrap text-foreground">
                {p.name?.default}
              </td>
              <td className="py-1.5 px-1 text-center text-muted">
                {p.position}
              </td>
              <td className="py-1.5 px-1 text-right text-muted">
                {p.gamesPlayed ?? 0}
              </td>
              <td className="py-1.5 px-1 text-right text-foreground">
                {p.goals ?? 0}
              </td>
              <td className="py-1.5 px-1 text-right text-foreground">
                {p.assists ?? 0}
              </td>
              <td className="py-1.5 px-1 text-right font-semibold text-foreground">
                {p.points ?? 0}
              </td>
              <td className="py-1.5 px-1 text-right text-muted">
                {formatPlusMinus(p.plusMinus)}
              </td>
              <td className="py-1.5 px-1 text-right text-muted">
                {p.pim ?? 0}
              </td>
              <td className="py-1.5 px-1 text-right text-muted">
                {p.powerPlayGoals ?? 0}
              </td>
              <td className="py-1.5 px-1 text-right text-muted">
                {p.gameWinningGoals ?? 0}
              </td>
              <td className="py-1.5 px-1 text-right text-muted">
                {p.shots ?? 0}
              </td>
              <td className="py-1.5 px-1 text-right text-muted">
                {p.blockedShots ?? 0}
              </td>
              <td className="py-1.5 px-1 text-right text-muted">
                {p.hits ?? 0}
              </td>
              <td className="py-1.5 pl-1 text-right text-muted">
                {p.avgTimeOnIce ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollShadow>
  );
}

export default function RosterSeasonCard({
  skaterSeasonStats,
  awayTeam,
  homeTeam,
}) {
  const awayKey = String(awayTeam?.id ?? "away");
  const homeKey = String(homeTeam?.id ?? "home");
  const [selectedKey, setSelectedKey] = useState(awayKey);

  const skaters = skaterSeasonStats?.skaters ?? [];
  if (skaters.length === 0) return null;

  const awaySkaters = skaters.filter((s) => s.teamId === awayTeam?.id);
  const homeSkaters = skaters.filter((s) => s.teamId === homeTeam?.id);

  return (
    <Card className="min-w-0 gap-3 overflow-hidden">
      <Tabs
        selectedKey={selectedKey}
        onSelectionChange={(key) => setSelectedKey(String(key))}
        className="w-full min-w-0"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
          <Card.Header>
            <Card.Title className="text-base font-semibold tracking-tight">
              Roster
            </Card.Title>
            <Card.Description className="text-xs">
              Regular season
            </Card.Description>
          </Card.Header>

          <Tabs.ListContainer className="w-full sm:w-auto">
            <Tabs.List aria-label="Team roster" className="w-full sm:w-auto">
              <Tabs.Tab id={awayKey} className="flex-1 text-xs sm:flex-none">
                {awayTeam?.commonName?.default ?? awayTeam?.abbrev}
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id={homeKey} className="flex-1 text-xs sm:flex-none">
                {homeTeam?.commonName?.default ?? homeTeam?.abbrev}
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>
        </div>

        <Tabs.Panel id={awayKey} className="pt-3">
          <RosterTable skaters={awaySkaters} />
        </Tabs.Panel>
        <Tabs.Panel id={homeKey} className="pt-3">
          <RosterTable skaters={homeSkaters} />
        </Tabs.Panel>
      </Tabs>
    </Card>
  );
}
