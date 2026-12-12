import { isGameFinished } from "@/lib/gameStatus";
import type { NhlScheduleGame } from "@/lib/nhl";

export interface CalendarCell {
  date: string | null;
  dayNumber: number | null;
  games: NhlScheduleGame[];
}

export interface MonthRecordSummary {
  gp: number;
  wins: number;
  losses: number;
  otLosses: number;
  homeGames: number;
  awayGames: number;
}

/**
 * Builds a 7-column (Sunday–Saturday) calendar grid for a `YYYY-MM` month,
 * aligning leading/trailing empty cells and grouping games onto their `YYYY-MM-DD` date.
 */
export function buildMonthCalendarCells(
  yearMonth: string,
  games: NhlScheduleGame[]
): CalendarCell[] {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return [];

  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1; // 0-indexed
  if (monthIdx < 0 || monthIdx > 11) return [];

  const firstDay = new Date(Date.UTC(year, monthIdx, 1));
  const leadingBlanks = firstDay.getUTCDay(); // 0 = Sun ... 6 = Sat
  const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();

  const byDate = new Map<string, NhlScheduleGame[]>();
  for (const g of games) {
    const key = g.gameDate?.slice(0, 10);
    if (!key) continue;
    const list = byDate.get(key) ?? [];
    list.push(g);
    byDate.set(key, list);
  }

  const cells: CalendarCell[] = [];
  for (let i = 0; i < leadingBlanks; i++) {
    cells.push({ date: null, dayNumber: null, games: [] });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${match[1]}-${match[2]}-${String(day).padStart(2, "0")}`;
    cells.push({
      date: dateStr,
      dayNumber: day,
      games: byDate.get(dateStr) ?? [],
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({ date: null, dayNumber: null, games: [] });
  }

  return cells;
}

/**
 * Computes completed W-L-OTL record and Home/Away game counts for a team's monthly slate.
 */
export function summarizeMonthRecord(
  teamAbbrev: string,
  games: NhlScheduleGame[]
): MonthRecordSummary {
  const code = teamAbbrev.toUpperCase();
  let gp = 0;
  let wins = 0;
  let losses = 0;
  let otLosses = 0;
  let homeGames = 0;
  let awayGames = 0;

  for (const g of games) {
    const isHome = g.homeTeam.abbrev?.toUpperCase() === code;
    if (isHome) homeGames += 1;
    else awayGames += 1;

    if (!isGameFinished(g.gameState)) continue;
    const teamScore = isHome ? g.homeTeam.score : g.awayTeam.score;
    const oppScore = isHome ? g.awayTeam.score : g.homeTeam.score;
    if (teamScore == null || oppScore == null) continue;

    gp += 1;
    if (teamScore > oppScore) {
      wins += 1;
    } else {
      const lastPeriod = g.gameOutcome?.lastPeriodType;
      if (lastPeriod === "OT" || lastPeriod === "SO") {
        otLosses += 1;
      } else {
        losses += 1;
      }
    }
  }

  return { gp, wins, losses, otLosses, homeGames, awayGames };
}
