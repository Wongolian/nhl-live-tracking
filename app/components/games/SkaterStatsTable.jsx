"use client";

import { useMemo, useState } from "react";
import { Card, ScrollShadow } from "@heroui/react";
import { getTeamPrimaryColor } from "../../lib/teams";

function parseToiSeconds(toi) {
  if (!toi || typeof toi !== "string") return 0;
  const [min, sec] = toi.split(":").map(Number);
  if (Number.isNaN(min) || Number.isNaN(sec)) return 0;
  return min * 60 + sec;
}

const COLUMNS = [
  { key: "goals", label: "G" },
  { key: "assists", label: "A" },
  { key: "points", label: "P" },
  { key: "plusMinus", label: "+/-" },
  { key: "sog", label: "SOG" },
  { key: "toi", label: "TOI" },
];

function getStatValue(player, key) {
  if (key === "toi") return parseToiSeconds(player.toi);
  return Number(player?.[key] ?? 0);
}

export default function SkaterStatsTable({
  title,
  skaters = [],
  teamAbbrev,
}) {
  const [sortKey, setSortKey] = useState("points");
  const [sortDir, setSortDir] = useState("desc");

  const brandColor = getTeamPrimaryColor(teamAbbrev, "#525252");

  const sorted = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return [...skaters].sort((a, b) => {
      const diff = getStatValue(a, sortKey) - getStatValue(b, sortKey);
      if (diff !== 0) return diff * dir;
      return (
        (b.points ?? 0) - (a.points ?? 0) ||
        (b.goals ?? 0) - (a.goals ?? 0) ||
        (b.assists ?? 0) - (a.assists ?? 0)
      );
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
        <ScrollShadow orientation="horizontal" className="w-full">
          <table className="w-full text-xs tabular-nums whitespace-nowrap">
          <thead>
            <tr className="border-b border-separator text-[11px] text-muted">
              <th className="py-1.5 text-left font-medium">Player</th>
              {COLUMNS.map((col) => {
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
                    className="py-1.5 text-right font-medium"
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
            {sorted.map((p) => (
              <tr
                key={p.playerId}
                className="border-b border-separator last:border-b-0"
              >
                <td className="max-w-[130px] truncate py-1.5 pr-2 font-medium text-foreground">
                  {p.name?.default}
                </td>
                <td className="py-1.5 text-right text-foreground">
                  {p.goals ?? 0}
                </td>
                <td className="py-1.5 text-right text-foreground">
                  {p.assists ?? 0}
                </td>
                <td className="py-1.5 text-right font-semibold text-foreground">
                  {p.points ?? 0}
                </td>
                <td className="py-1.5 text-right text-muted">
                  {p.plusMinus ?? 0}
                </td>
                <td className="py-1.5 text-right text-muted">{p.sog ?? 0}</td>
                <td className="py-1.5 text-right text-muted">
                  {p.toi ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </ScrollShadow>
      </Card.Content>
    </Card>
  );
}
