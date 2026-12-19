import {
  normalizeGames,
  normalizeProfile,
  type PlayerHeader,
  type PlayerBio,
  type PlayerStats,
  type PlayerGame,
} from "./player-v2";
import { fetchPlayerFeed, playerFeedRetrySeconds } from "./player-feed";
import { cacheLife } from "next/cache";
import { PLAYER_ID_REGEX } from "@/lib/cacheKeys";
import { fetchWithTimeout, NHL_API_BASE, NhlApiError } from "./client";
import type {
  NhlPlayerGameLogResponse,
  NhlPlayerLandingResponse,
} from "./types";

function validatePlayerId(playerId: string): string {
  const clean = String(playerId).trim();
  if (!PLAYER_ID_REGEX.test(clean)) {
    throw new NhlApiError("Invalid NHL player ID.", 400);
  }
  return clean;
}

const PLAYER_BASE = "https://api-web.nhle.com/v2/player";

async function getHeader(id: string) {
  "use cache";
  cacheLife("leagueData");
  const header = await fetchPlayerFeed<PlayerHeader>(
    PLAYER_BASE + "/" + id + "/header",
  );
  return header?.playerId === Number(id) ? header : null;
}

async function getPlayerBio(id: string) {
  "use cache";
  cacheLife("completed");
  return fetchPlayerFeed<PlayerBio>(PLAYER_BASE + "/" + id + "/bio");
}

async function getPlayerStats(id: string) {
  "use cache";
  cacheLife("leagueData");
  return fetchPlayerFeed<PlayerStats>(PLAYER_BASE + "/" + id + "/player-stats");
}

export async function fetchNhlPlayerSeasons(playerId: string, gameType: 2 | 3) {
  const id = validatePlayerId(playerId);
  const stats = await getPlayerStats(id).catch(() => null);
  const rows = stats?.seasonTotals ?? (await legacyProfile(id))?.seasonTotals;
  return rows
    ?.filter(
      (row) =>
        row.gameTypeId === gameType &&
        (typeof row.leagueAbbrev === "string"
          ? row.leagueAbbrev
          : row.leagueAbbrev?.default) === "NHL",
    )
    .map((row) => row.season);
}

async function legacyProfile(id: string) {
  "use cache";
  cacheLife("liveScores");
  return fetchPlayerFeed<NhlPlayerLandingResponse>(
    NHL_API_BASE + "/player/" + id + "/landing",
  );
}

export async function fetchNhlPlayerHeader(playerId: string) {
  const id = validatePlayerId(playerId);
  const header = await getHeader(id).catch(() => null);
  return header ? normalizeProfile(header) : legacyProfile(id);
}

export async function fetchNhlPlayerLanding(
  playerId: string,
  view: "profile" | "compare" | "watchlist" = "profile",
): Promise<NhlPlayerLandingResponse | null> {
  "use cache";
  const id = validatePlayerId(playerId);
  const [header, stats, bio] = await Promise.all([
    getHeader(id).catch(() => null),
    getPlayerStats(id).catch(() => null),
    view === "watchlist"
      ? null
      : getPlayerBio(id).catch(() => null),
  ]);

  const incomplete =
    !header || !stats?.statline || (view !== "watchlist" && !bio);
  if (incomplete) cacheLife("liveScores");
  else cacheLife("leagueData");
  if (!header && view === "profile") return legacyProfile(id);
  if (!stats && view === "compare" && playerFeedRetrySeconds()) {
    throw new NhlApiError("NHL player statistics are rate limited.", 429);
  }
  const player = header ? normalizeProfile(header, stats ?? undefined, bio ?? undefined) : await legacyProfile(id);
  if (!player) return null;
  if (incomplete && header) {
    const fallback = await legacyProfile(id).catch(() => null);
    if (fallback) {
      if (!stats?.statline) {
        player.featuredStats = fallback.featuredStats;
        player.careerTotals = fallback.careerTotals;
        player.seasonTotals = fallback.seasonTotals;
        player.last5Games = fallback.last5Games;
      }
      if (!bio && view !== "watchlist") {
        player.birthDate = fallback.birthDate;
        player.birthCity = fallback.birthCity;
        player.birthCountry = fallback.birthCountry;
        player.birthStateProvince = fallback.birthStateProvince;
        player.shootsCatches = fallback.shootsCatches;
        player.draftDetails = fallback.draftDetails;
        player.awards = fallback.awards;
      }
    }
  }
  if (view !== "profile") {
    // Do not mutate an object shared with the last-good legacy snapshot.
    const compact = { ...player };
    delete compact.seasonTotals;
    delete compact.biography;
    delete compact.awards;
    delete compact.last5Games;
    delete compact.recentTotals;
    delete compact.ranks;
    delete compact.careerRanks;
    return compact;
  }
  return player;
}

export async function fetchNhlPlayerGameLog(
  playerId: string,
): Promise<NhlPlayerGameLogResponse | null> {
  "use cache";
  const id = validatePlayerId(playerId);
  const path = "/" + id + "/game-log/now";
  const log = await fetchPlayerFeed<{
    seasonId?: number;
    gameTypeId?: number;
    gameLog: PlayerGame[];
  }>(PLAYER_BASE + path).catch(() => null);
  if (Array.isArray(log?.gameLog)) {
    cacheLife("leagueData");
    return {
      seasonId: log.seasonId,
      gameTypeId: log.gameTypeId,
      gameLog: normalizeGames(log.gameLog),
    };
  }
  cacheLife("liveScores");
  return fetchPlayerFeed<NhlPlayerGameLogResponse>(
    NHL_API_BASE + "/player" + path,
  );
}
export interface NhlPlayerSearchHit {
  playerId?: string | number;
  name?: string;
  positionCode?: string;
  teamAbbrev?: string | null;
  lastTeamAbbrev?: string | null;
  lastSeasonId?: string | null;
  sweaterNumber?: number | null;
  active?: boolean;
}

export async function fetchNhlPlayerSearch(
  query: string,
): Promise<NhlPlayerSearchHit[]> {
  "use cache";

  const clean = query.trim();
  if (clean.length < 2) {
    cacheLife("leagueData");
    return [];
  }

  const url = `https://search.d3.nhle.com/api/v1/search/player?culture=en-us&limit=20&q=${encodeURIComponent(
    clean,
  )}`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) {
    throw new NhlApiError("Upstream player search unavailable", res.status);
  }

  cacheLife("leagueData");
  const raw = (await res.json()) as NhlPlayerSearchHit[];
  return Array.isArray(raw) ? raw : [];
}
