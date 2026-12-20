import { mapLimited } from "@/lib/parallel";
import { NextRequest, NextResponse } from "next/server";
import { PLAYER_ID_REGEX } from "@/lib/cacheKeys";
import {
  deriveSpecialTeamsAndGwg,
  type PlayerGameSpecialStats,
} from "@/lib/fantasy-scoring";
import { getGameStatusLabel, isGameUpcoming } from "@/lib/gameStatus";
import {
  fetchNhlGameDetails,
  fetchNhlPlayerLanding,
  fetchNhlScores,
  type NhlBoxscoreGoalie,
  type NhlBoxscoreResponse,
  type NhlBoxscoreSkater,
  type NhlGameDetailsPayload,
  type NhlScoreboardGame,
} from "@/lib/nhl";

export interface WatchlistTonightGame {
  gameId: number;
  gameState: string;
  statusLabel: string;
  startTimeUTC?: string;
  opponentAbbrev: string;
  isHome: boolean;
  teamScore: number | null;
  oppScore: number | null;
}

export interface WatchlistSkaterTonight {
  goals: number;
  assists: number;
  points: number;
  plusMinus: number;
  ppg: number;
  ppa: number;
  ppp: number;
  shg: number;
  sha: number;
  gwg: number;
  sog: number;
  hits: number;
  blockedShots: number;
  pim: number;
  toi: string;
}

export interface WatchlistGoalieTonight {
  saves: number;
  shotsAgainst: number;
  goalsAgainst: number;
  savePctg: number | null;
  decision: string | null;
  toi: string;
}

export interface WatchlistTonightItem {
  id: string;
  name: string;
  teamAbbrev: string | null;
  position: string;
  sweaterNumber: number | null;
  headshot: string | null;
  seasonSummary: string;
  game: WatchlistTonightGame | null;
  skaterTonight: WatchlistSkaterTonight | null;
  goalieTonight: WatchlistGoalieTonight | null;
}

export interface WatchlistTonightResponse {
  date: string | null;
  items: WatchlistTonightItem[];
  missingIds?: string[];
}

function findSkaterInBoxscore(
  box: NhlBoxscoreResponse | null,
  playerId: number,
): NhlBoxscoreSkater | null {
  if (!box?.playerByGameStats) return null;
  const groups = [
    ...(box.playerByGameStats.awayTeam?.forwards ?? []),
    ...(box.playerByGameStats.awayTeam?.defense ?? []),
    ...(box.playerByGameStats.homeTeam?.forwards ?? []),
    ...(box.playerByGameStats.homeTeam?.defense ?? []),
  ];
  return groups.find((p) => p.playerId === playerId) ?? null;
}

function findGoalieInBoxscore(
  box: NhlBoxscoreResponse | null,
  playerId: number,
): NhlBoxscoreGoalie | null {
  if (!box?.playerByGameStats) return null;
  const groups = [
    ...(box.playerByGameStats.awayTeam?.goalies ?? []),
    ...(box.playerByGameStats.homeTeam?.goalies ?? []),
  ];
  return groups.find((p) => p.playerId === playerId) ?? null;
}

function parseSlashStat(raw?: string): { made: number; total: number } | null {
  if (!raw || !raw.includes("/")) return null;
  const [a, b] = raw.split("/").map(Number);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return { made: a, total: b };
}

/**
 * Aggregates live/final boxscore + special-teams fantasy stats for up to 24 watched player IDs.
 * Fans out player landings in parallel, then deduplicates unique live/final gameIds before fetching
 * game details so teammates share a single boxscore/landing lookup.
 */
export async function GET(request: NextRequest) {
  const idsParam = request.nextUrl.searchParams.get("ids") ?? "";
  const ids = Array.from(
    new Set(
      idsParam
        .split(",")
        .map((s) => s.trim())
        .filter((s) => PLAYER_ID_REGEX.test(s)),
    ),
  )
    .sort()
    .slice(0, 24);

  if (ids.length === 0) {
    return NextResponse.json({
      date: null,
      items: [],
    } satisfies WatchlistTonightResponse);
  }

  try {
    const [scores, landings] = await Promise.all([
      fetchNhlScores(null),
      mapLimited(ids, 6, (id) => fetchNhlPlayerLanding(id, "watchlist").catch(() => null)),
    ]);

    const gamesByTeam = new Map<string, NhlScoreboardGame>();
    for (const g of scores?.games ?? []) {
      gamesByTeam.set(g.awayTeam.abbrev.toUpperCase(), g);
      gamesByTeam.set(g.homeTeam.abbrev.toUpperCase(), g);
    }

    // Collect unique live/final games we need boxscores for
    const neededGameIds = new Set<number>();
    for (const p of landings) {
      const team = p?.currentTeamAbbrev?.toUpperCase();
      if (!team) continue;
      const game = gamesByTeam.get(team);
      if (game && !isGameUpcoming(game)) {
        neededGameIds.add(game.id);
      }
    }

    const gameDetailsMap = new Map<number, NhlGameDetailsPayload | null>();
    const specialStatsByGame = new Map<
      number,
      Map<number, PlayerGameSpecialStats>
    >();
    const gamesById = new Map<number, NhlScoreboardGame>(
      (scores?.games ?? []).map((g) => [g.id, g]),
    );

    await mapLimited(Array.from(neededGameIds), 3, async (gid) => {
      const details = await fetchNhlGameDetails(String(gid)).catch(() => null);
      gameDetailsMap.set(gid, details);
      const sg = gamesById.get(gid);
      specialStatsByGame.set(
        gid,
        deriveSpecialTeamsAndGwg(
          details?.landing,
          sg?.awayTeam.score,
          sg?.homeTeam.score,
        ),
      );
    });

    const items: WatchlistTonightItem[] = [];

    for (const landing of landings) {
      if (!landing) continue;
      const pid = landing.playerId;
      const isGoalie = landing.position === "G";
      const teamAbbrev = landing.currentTeamAbbrev?.toUpperCase() ?? null;
      const name = `${landing.firstName?.default ?? ""} ${
        landing.lastName?.default ?? ""
      }`.trim();

      const cur = landing.featuredStats?.regularSeason?.subSeason;
      const seasonSummary = !cur
        ? "Season stats unavailable"
        : isGoalie
          ? `${cur?.wins ?? 0}-${cur?.losses ?? 0}-${cur?.otLosses ?? 0} • ${
              cur?.savePctg != null
                ? `.${Math.round(cur.savePctg * 1000)
                    .toString()
                    .padStart(3, "0")}`
                : "—"
            } SV%`
          : `${cur?.gamesPlayed ?? 0} GP • ${cur?.goals ?? 0}G ${
              cur?.assists ?? 0
            }A ${cur?.points ?? 0}P`;

      const matchedGame = teamAbbrev
        ? (gamesByTeam.get(teamAbbrev) ?? null)
        : null;
      let gameInfo: WatchlistTonightGame | null = null;
      let skaterTonight: WatchlistSkaterTonight | null = null;
      let goalieTonight: WatchlistGoalieTonight | null = null;

      if (matchedGame && teamAbbrev) {
        const isHome = matchedGame.homeTeam.abbrev.toUpperCase() === teamAbbrev;
        const upcoming = isGameUpcoming(matchedGame);
        gameInfo = {
          gameId: matchedGame.id,
          gameState: matchedGame.gameState ?? "",
          statusLabel: getGameStatusLabel(matchedGame) ?? "",
          startTimeUTC: matchedGame.startTimeUTC,
          opponentAbbrev: isHome
            ? matchedGame.awayTeam.abbrev
            : matchedGame.homeTeam.abbrev,
          isHome,
          teamScore: upcoming
            ? null
            : isHome
              ? (matchedGame.homeTeam.score ?? 0)
              : (matchedGame.awayTeam.score ?? 0),
          oppScore: upcoming
            ? null
            : isHome
              ? (matchedGame.awayTeam.score ?? 0)
              : (matchedGame.homeTeam.score ?? 0),
        };

        const box = gameDetailsMap.get(matchedGame.id)?.boxscore ?? null;
        if (box && !upcoming) {
          if (isGoalie) {
            const gStat = findGoalieInBoxscore(box, pid);
            if (gStat) {
              const rawSaveShots = (
                gStat as NhlBoxscoreGoalie & { saveShotsAgainst?: string }
              ).saveShotsAgainst;
              const parsed = parseSlashStat(rawSaveShots);
              const saves = gStat.saves ?? parsed?.made ?? 0;
              const shotsAgainst = gStat.shotsAgainst ?? parsed?.total ?? 0;
              const goalsAgainst =
                gStat.goalsAgainst ?? Math.max(0, shotsAgainst - saves);
              const numericPct =
                gStat.savePctg != null ? Number(gStat.savePctg) : null;
              goalieTonight = {
                saves,
                shotsAgainst,
                goalsAgainst,
                savePctg:
                  numericPct != null && !Number.isNaN(numericPct)
                    ? numericPct
                    : shotsAgainst > 0
                      ? saves / shotsAgainst
                      : null,
                decision: gStat.decision ?? null,
                toi: gStat.toi ?? "00:00",
              };
            }
          } else {
            const sStat = findSkaterInBoxscore(box, pid);
            if (sStat) {
              const special = specialStatsByGame.get(matchedGame.id)?.get(pid);
              const ppg = special?.ppg ?? sStat.powerPlayGoals ?? 0;
              const ppa = special?.ppa ?? 0;
              const ppp = Math.max(
                special?.ppp ?? 0,
                sStat.powerPlayGoals ?? 0,
              );
              skaterTonight = {
                goals: sStat.goals ?? 0,
                assists: sStat.assists ?? 0,
                points: sStat.points ?? 0,
                plusMinus: sStat.plusMinus ?? 0,
                ppg,
                ppa,
                ppp,
                shg: special?.shg ?? 0,
                sha: special?.sha ?? 0,
                gwg: special?.gwg ?? 0,
                sog: sStat.sog ?? 0,
                hits: sStat.hits ?? 0,
                blockedShots: sStat.blockedShots ?? 0,
                pim: sStat.pim ?? 0,
                toi: sStat.toi ?? "00:00",
              };
            }
          }
        }
      }

      items.push({
        id: String(pid),
        name,
        teamAbbrev,
        position: landing.position ?? "F",
        sweaterNumber: landing.sweaterNumber ?? null,
        headshot: landing.headshot ?? null,
        seasonSummary,
        game: gameInfo,
        skaterTonight,
        goalieTonight,
      });
    }

    return NextResponse.json(
      {
        date: scores?.currentDate ?? null,
        missingIds: ids.filter((_, i) => !landings[i]),
        items,
      } satisfies WatchlistTonightResponse,
      {
        headers: {
          "Cache-Control": landings.some(p => !p) ? "no-store" : "public, s-maxage=15, stale-while-revalidate=45",
        },
      },
    );
  } catch (err) {
    console.error("Error in /api/watchlist/tonight:", err);
    return NextResponse.json(
      { error: "Failed to load tonight's watchlist stats." },
      { status: 500 },
    );
  }
}
