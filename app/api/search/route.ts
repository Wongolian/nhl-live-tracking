import { NextResponse } from "next/server";
import {
  fetchNhlGoalieLeaders,
  fetchNhlScores,
  fetchNhlSkaterLeaders,
  type NhlLeaderEntry,
} from "@/lib/nhl";

export interface QuickSearchPlayer {
  id: number;
  name: string;
  teamAbbrev: string;
  position: string;
  headshot?: string;
  statHint: string;
}

export interface QuickSearchGame {
  id: number;
  awayAbbrev: string;
  homeAbbrev: string;
  awayScore?: number;
  homeScore?: number;
  gameState?: string;
}

export interface QuickSearchPayload {
  players: QuickSearchPlayer[];
  games: QuickSearchGame[];
}

export async function GET() {
  try {
    const [scores, skaters, goalies] = await Promise.all([
      fetchNhlScores(null).catch(() => null),
      fetchNhlSkaterLeaders(25).catch(() => null),
      fetchNhlGoalieLeaders(15).catch(() => null),
    ]);

    const playerMap = new Map<number, QuickSearchPlayer>();
    const addLeaders = (
      entries: NhlLeaderEntry[] | undefined,
      labelFn: (entry: NhlLeaderEntry) => string
    ) => {
      for (const entry of entries ?? []) {
        if (playerMap.has(entry.id)) continue;
        const name = `${entry.firstName?.default ?? ""} ${
          entry.lastName?.default ?? ""
        }`.trim();
        if (!name) continue;
        playerMap.set(entry.id, {
          id: entry.id,
          name,
          teamAbbrev: entry.teamAbbrev,
          position: entry.position ?? "",
          headshot: entry.headshot,
          statHint: labelFn(entry),
        });
      }
    };

    addLeaders(skaters?.points, (e) => `${e.value} PTS`);
    addLeaders(skaters?.goals, (e) => `${e.value} G`);
    addLeaders(skaters?.assists, (e) => `${e.value} A`);
    addLeaders(goalies?.wins, (e) => `${e.value} W`);
    addLeaders(goalies?.savePctg, (e) => `${(e.value * 100).toFixed(1)}% SV`);

    const games: QuickSearchGame[] = (scores?.games ?? []).map((g) => ({
      id: g.id,
      awayAbbrev: g.awayTeam.abbrev,
      homeAbbrev: g.homeTeam.abbrev,
      awayScore: g.awayTeam.score,
      homeScore: g.homeTeam.score,
      gameState: g.gameState,
    }));

    const payload: QuickSearchPayload = {
      players: Array.from(playerMap.values()),
      games,
    };

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, max-age=60, s-maxage=120, stale-while-revalidate=300",
      },
    });
  } catch (err) {
    console.error("Error building search index:", err);
    return NextResponse.json({ players: [], games: [] }, { status: 200 });
  }
}
