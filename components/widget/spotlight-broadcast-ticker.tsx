"use client";
import { useMotionPlayback } from "@/lib/use-motion";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { formatSavePct } from "@/lib/formatters";
import { getGameStatusLabel, isGameUpcoming } from "@/lib/gameStatus";
import type {
  NhlBoxscoreGoalie,
  NhlBoxscoreSkater,
  NhlGameDetailsPayload,
  NhlScoreboardGame,
} from "@/lib/nhl";

interface TickerSlide {
  badge: string;
  items: string[];
}

function lastNameOnly(full?: string | null): string {
  if (!full) return "";
  const parts = full.trim().split(/\s+/);
  return parts.length > 1 ? parts.slice(1).join(" ") : parts[0];
}

function formatSkaterSnippet(s: NhlBoxscoreSkater): string {
  const name = lastNameOnly(s.name?.default);
  const g = s.goals ?? 0;
  const a = s.assists ?? 0;
  const sog = s.sog ?? 0;
  const parts: string[] = [];
  if (g > 0) parts.push(`${g}G`);
  if (a > 0) parts.push(`${a}A`);
  if (parts.length === 0) parts.push(`${sog} SOG`);
  return `${name}: ${parts.join(" ")}`;
}

function buildSkaterSlide(
  label: string,
  teamStats?: { forwards?: NhlBoxscoreSkater[]; defense?: NhlBoxscoreSkater[] },
): TickerSlide | null {
  const all = [...(teamStats?.forwards ?? []), ...(teamStats?.defense ?? [])];
  if (all.length === 0) return null;
  const top = [...all]
    .sort(
      (a, b) =>
        (b.points ?? 0) - (a.points ?? 0) ||
        (b.goals ?? 0) - (a.goals ?? 0) ||
        (b.sog ?? 0) - (a.sog ?? 0),
    )
    .slice(0, 3);
  return {
    badge: label,
    items: top.map(formatSkaterSnippet),
  };
}

function formatGoalieSnippet(abbrev: string, g: NhlBoxscoreGoalie): string {
  const name = lastNameOnly(g.name?.default);
  const saves =
    g.saves ?? Math.max(0, (g.shotsAgainst ?? 0) - (g.goalsAgainst ?? 0));
  const sa = g.shotsAgainst ?? 0;
  const svPct = formatSavePct(g.savePctg, sa);
  return `${abbrev} ${name}: ${saves}/${sa} (${svPct})`;
}

function buildGoaliesSlide(
  awayAbbrev: string,
  homeAbbrev: string,
  awayGoalies?: NhlBoxscoreGoalie[],
  homeGoalies?: NhlBoxscoreGoalie[],
): TickerSlide | null {
  const played = (list?: NhlBoxscoreGoalie[]) =>
    (list ?? []).filter(
      (g) => (g.shotsAgainst ?? 0) > 0 || (g.toi && g.toi !== "00:00"),
    );
  const items = [
    ...played(awayGoalies).map((g) => formatGoalieSnippet(awayAbbrev, g)),
    ...played(homeGoalies).map((g) => formatGoalieSnippet(homeAbbrev, g)),
  ];
  if (items.length === 0) return null;
  return { badge: "GOALIES", items };
}

export function SpotlightBroadcastTicker({
  games,
  activeGameId,
  details,
  paused,
  onSelectGame,
}: {
  games: NhlScoreboardGame[];
  activeGameId: number;
  details?: NhlGameDetailsPayload;
  paused: boolean;
  onSelectGame: (id: number) => void;
}) {
  const [index, set] = useState(0);
  const [playing, setPlaying] = useMotionPlayback();
  const stop = !playing;
  const box = details?.boxscore;
  const stats = box?.playerByGameStats;
  const slides =
    stats && box?.awayTeam && box.homeTeam
      ? [
          buildSkaterSlide(box.awayTeam.abbrev, stats.awayTeam),
          buildSkaterSlide(box.homeTeam.abbrev, stats.homeTeam),
          buildGoaliesSlide(
            box.awayTeam.abbrev,
            box.homeTeam.abbrev,
            stats.awayTeam?.goalies,
            stats.homeTeam?.goalies,
          ),
        ].filter((s): s is TickerSlide => !!s)
      : [];
  const count = slides.length;
  useEffect(() => {
    if (paused || stop || count < 2) return;
    const timer = setInterval(() => {
      if (!document.hidden) set((i) => (i + 1) % count);
    }, 6500);
    return () => clearInterval(timer);
  }, [paused, stop, count]);
  const slide = slides[index % count];
  return (
    <div className="bottom-line">
      <div className="game-strip">
        {games.map((g) => (
          <button
            key={g.id}
            aria-pressed={g.id === activeGameId}
            onClick={() => onSelectGame(g.id)}
          >
            {g.awayTeam.abbrev}{" "}
            {isGameUpcoming(g) ? (
              <LocalDateTime
                iso={g.startTimeUTC}
                options={{ hour: "numeric", minute: "2-digit" }}
              />
            ) : (
              <b>
                {g.awayTeam.score ?? 0}–{g.homeTeam.score ?? 0}
              </b>
            )}{" "}
            {g.homeTeam.abbrev}
            <small>{getGameStatusLabel(g)}</small>
          </button>
        ))}
      </div>
      {slide && (
        <button
          className="ticker-stats"
          title={stop ? "Play player stats" : "Pause player stats"}
          onClick={() => setPlaying(stop)}
        >
          <span className="sr-only">{stop ? "Play player stats" : "Pause player stats"}</span>
          {stop ? <Play size={15} /> : <Pause size={15} />}
          <b>{slide.badge}</b>
          <span>{slide.items.join("   /   ")}</span>
        </button>
      )}
    </div>
  );
}
