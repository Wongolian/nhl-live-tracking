import { cacheLife } from "next/cache";
import { fetchWithTimeout } from "@/lib/nhl/client";
import { getAllTeams } from "@/lib/teams";

const ESPN_NHL_BASE =
  "https://site.api.espn.com/apis/site/v2/sports/hockey/nhl";

export interface EspnInjuryItem {
  id: string;
  playerName: string;
  shortName: string;
  position: string | null;
  headshot: string | null;
  status: string;
  injuryType: string | null;
  returnDate: string | null;
  comment: string | null;
}

export interface EspnProbableGoalie {
  name: string;
  shortName: string;
  jersey: string | null;
  headshot: string | null;
  status: string; // e.g. "Confirmed", "Expected", "Probable"
  isConfirmed: boolean;
}

export interface EspnGameProbables {
  awayAbbrev: string;
  homeAbbrev: string;
  awayGoalie: EspnProbableGoalie | null;
  homeGoalie: EspnProbableGoalie | null;
}

export type TransactionCategory =
  | "injury"
  | "recall"
  | "waivers"
  | "trade"
  | "signing"
  | "roster";

export interface EspnTransactionItem {
  id: string;
  date: string;
  description: string;
  teamAbbrev: string | null;
  teamName: string;
  category: TransactionCategory;
}

export interface LeagueNewsItem {
  id: string;
  headline: string;
  summary: string;
  published: string;
  url: string;
  imageUrl: string | null;
  source: "NHL.com" | "ESPN";
  tags: string[];
}

// Strict policy filter: strip all betting/odds headlines, summaries, and links from external feeds.
const GAMBLING_PATTERN =
  /\b(bet|bets|betting|odds|sportsbook|parlay|parlays|wager|wagering|gambling|puck line|moneyline|over\/under|prop bets?|espn bet|draftkings|fanduel|caesars|betmgm|pickcenter|against the spread)\b/i;

/** Returns true if any supplied string mentions betting/gambling terms. */
export function isGamblingContent(parts: (string | null | undefined)[]): boolean {
  const combined = parts.filter(Boolean).join(" ");
  return GAMBLING_PATTERN.test(combined);
}

/** Maps raw ESPN transaction descriptions to typed category filter badges. */
export function classifyTransaction(description: string): TransactionCategory {
  if (/\b(traded|acquired|trade)\b/i.test(description)) return "trade";
  if (/\b(injured reserve|ltir|\bir\b|injured list)\b/i.test(description)) {
    return "injury";
  }
  if (/\b(waivers?|claimed off|cleared waivers)\b/i.test(description)) {
    return "waivers";
  }
  if (/\b(recalled|reassigned|assigned|loaned|ahl|echl)\b/i.test(description)) {
    return "recall";
  }
  if (/\b(signed|re-signed|extension|contract|agreed to terms)\b/i.test(description)) {
    return "signing";
  }
  return "roster";
}

// ESPN frequently uses 2-letter or legacy hockey abbreviations (e.g. TB, LA, SJ, UTAH).
const ESPN_ABBREV_ALIASES: Record<string, string> = {
  TB: "TBL",
  LA: "LAK",
  SJ: "SJS",
  NJ: "NJD",
  UTAH: "UTA",
  MON: "MTL",
  WAS: "WSH",
  CLB: "CBJ",
  CAL: "CGY",
  WIN: "WPG",
  VEG: "VGK",
};

const TEAM_NAME_TO_ABBREV = new Map<string, string>();
for (const t of getAllTeams()) {
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  TEAM_NAME_TO_ABBREV.set(norm(t.fullName), t.abbrev);
  TEAM_NAME_TO_ABBREV.set(norm(t.commonName), t.abbrev);
}
// Extra ESPN displayName aliases (e.g. Utah Hockey Club -> UTA)
TEAM_NAME_TO_ABBREV.set("utahhockeyclub", "UTA");

/**
 * Normalizes an ESPN team abbreviation or display name into a canonical 3-letter NHL abbrev.
 */
export function normalizeEspnTeamAbbrev(
  rawAbbrev?: string | null,
  displayName?: string | null
): string | null {
  if (rawAbbrev) {
    const upper = rawAbbrev.trim().toUpperCase();
    if (ESPN_ABBREV_ALIASES[upper]) return ESPN_ABBREV_ALIASES[upper];
    if (upper.length === 3) return upper;
  }
  if (displayName) {
    const norm = displayName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    const found = TEAM_NAME_TO_ABBREV.get(norm);
    if (found) return found;
  }
  return null;
}

interface RawEspnInjury {
  id?: string | number;
  status?: string;
  shortComment?: string;
  longComment?: string;
  details?: {
    type?: string;
    returnDate?: string;
  };
  athlete?: {
    displayName?: string;
    shortName?: string;
    headshot?: { href?: string } | string;
    position?: { abbreviation?: string };
  };
}

interface RawEspnTeamInjuries {
  displayName?: string;
  injuries?: RawEspnInjury[];
}

export async function fetchEspnInjuriesByTeam(): Promise<
  Record<string, EspnInjuryItem[]>
> {
  "use cache";

  try {
    const res = await fetchWithTimeout(`${ESPN_NHL_BASE}/injuries`);
    if (!res.ok) {
      cacheLife("liveScores");
      return {};
    }
    const json = (await res.json()) as { injuries?: RawEspnTeamInjuries[] };
    const result: Record<string, EspnInjuryItem[]> = {};

    for (const teamBlock of json.injuries ?? []) {
      const abbrev = normalizeEspnTeamAbbrev(null, teamBlock.displayName);
      if (!abbrev) continue;

      const items: EspnInjuryItem[] = [];
      for (const raw of teamBlock.injuries ?? []) {
        const name = raw.athlete?.displayName?.trim();
        if (!name) continue;
        const headshot =
          typeof raw.athlete?.headshot === "string"
            ? raw.athlete.headshot
            : (raw.athlete?.headshot?.href ?? null);
        items.push({
          id: String(raw.id ?? `${abbrev}-${name}`),
          playerName: name,
          shortName: raw.athlete?.shortName?.trim() || name,
          position: raw.athlete?.position?.abbreviation ?? null,
          headshot,
          status: raw.status?.trim() || "Out",
          injuryType: raw.details?.type?.trim() || null,
          returnDate: raw.details?.returnDate?.trim() || null,
          comment: raw.shortComment?.trim() || null,
        });
      }

      if (items.length > 0) {
        result[abbrev] = items;
      }
    }

    cacheLife("leagueData");
    return result;
  } catch {
    cacheLife("liveScores");
    return {};
  }
}

interface RawEspnProbable {
  name?: string;
  athlete?: {
    displayName?: string;
    shortName?: string;
    headshot?: string | { href?: string };
    jersey?: string;
  };
  status?: {
    name?: string;
    type?: string;
  };
}

interface RawEspnCompetitor {
  homeAway?: "home" | "away";
  team?: {
    abbreviation?: string;
    displayName?: string;
  };
  probables?: RawEspnProbable[];
}

interface RawEspnEvent {
  competitions?: {
    competitors?: RawEspnCompetitor[];
  }[];
}

function extractGoalie(comp?: RawEspnCompetitor): EspnProbableGoalie | null {
  const prob = (comp?.probables ?? []).find(
    (p) =>
      p.name === "probableStartingGoalie" ||
      Boolean(p.athlete?.displayName)
  );
  if (!prob?.athlete?.displayName) return null;

  const headshot =
    typeof prob.athlete.headshot === "string"
      ? prob.athlete.headshot
      : (prob.athlete.headshot?.href ?? null);
  const statusName = prob.status?.name?.trim() || "Expected";
  const isConfirmed =
    prob.status?.type?.toLowerCase() === "confirmed" ||
    statusName.toLowerCase() === "confirmed";

  return {
    name: prob.athlete.displayName,
    shortName: prob.athlete.shortName || prob.athlete.displayName,
    jersey: prob.athlete.jersey ?? null,
    headshot,
    status: statusName,
    isConfirmed,
  };
}

export async function fetchEspnProbableGoalies(
  isoDate?: string | null
): Promise<Record<string, EspnGameProbables>> {
  "use cache";
  cacheLife("liveScores");

  try {
    const cleanDate =
      isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)
        ? isoDate.replaceAll("-", "")
        : null;
    const url = cleanDate
      ? `${ESPN_NHL_BASE}/scoreboard?dates=${cleanDate}`
      : `${ESPN_NHL_BASE}/scoreboard`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return {};
    const json = (await res.json()) as { events?: RawEspnEvent[] };
    const result: Record<string, EspnGameProbables> = {};

    for (const ev of json.events ?? []) {
      const comps = ev.competitions?.[0]?.competitors ?? [];
      const awayComp = comps.find((c) => c.homeAway === "away");
      const homeComp = comps.find((c) => c.homeAway === "home");
      const awayAbbrev = normalizeEspnTeamAbbrev(
        awayComp?.team?.abbreviation,
        awayComp?.team?.displayName
      );
      const homeAbbrev = normalizeEspnTeamAbbrev(
        homeComp?.team?.abbreviation,
        homeComp?.team?.displayName
      );
      if (!awayAbbrev || !homeAbbrev) continue;

      const awayGoalie = extractGoalie(awayComp);
      const homeGoalie = extractGoalie(homeComp);
      if (awayGoalie || homeGoalie) {
        result[`${awayAbbrev}@${homeAbbrev}`] = {
          awayAbbrev,
          homeAbbrev,
          awayGoalie,
          homeGoalie,
        };
      }
    }

    return result;
  } catch {
    return {};
  }
}

interface RawEspnTransaction {
  date?: string;
  description?: string;
  team?: {
    id?: string;
    abbreviation?: string;
    displayName?: string;
  };
}

export async function fetchEspnTransactions(
  limit = 40
): Promise<EspnTransactionItem[]> {
  "use cache";

  try {
    const safeLimit = Math.max(5, Math.min(100, Math.round(limit)));
    // Fetch at least 60 items so small widget limits (e.g. txLimit=8) draw from
    // the same full recent pool as /news before sorting newest-first.
    const fetchLimit = Math.max(60, safeLimit);
    const res = await fetchWithTimeout(
      `${ESPN_NHL_BASE}/transactions?limit=${fetchLimit}`
    );
    if (!res.ok) {
      cacheLife("liveScores");
      return [];
    }
    const json = (await res.json()) as {
      transactions?: RawEspnTransaction[];
    };

    const items: EspnTransactionItem[] = [];
    for (let i = 0; i < (json.transactions ?? []).length; i++) {
      const tx = json.transactions![i];
      const description = tx.description?.trim();
      if (!description) continue;
      const teamAbbrev = normalizeEspnTeamAbbrev(
        tx.team?.abbreviation,
        tx.team?.displayName
      );
      const teamName = tx.team?.displayName?.trim() || teamAbbrev || "NHL";
      const date = tx.date ?? "";
      items.push({
        id: `${date}-${teamAbbrev ?? "NHL"}-${i}`,
        date,
        description,
        teamAbbrev,
        teamName,
        category: classifyTransaction(description),
      });
    }

    items.sort((a, b) => {
      const ta = Date.parse(a.date);
      const tb = Date.parse(b.date);
      const validA = Number.isFinite(ta) ? ta : 0;
      const validB = Number.isFinite(tb) ? tb : 0;
      return validB - validA;
    });

    cacheLife("wire");
    return items.slice(0, safeLimit);
  } catch {
    cacheLife("liveScores");
    return [];
  }
}

interface RawEspnArticle {
  dataSourceIdentifier?: string;
  id?: string | number;
  headline?: string;
  description?: string;
  published?: string;
  links?: {
    web?: { href?: string };
  };
  images?: { url?: string }[];
  categories?: { description?: string; type?: string }[];
}

export async function fetchEspnNews(limit = 20): Promise<LeagueNewsItem[]> {
  "use cache";

  try {
    const safeLimit = Math.max(5, Math.min(50, Math.round(limit)));
    // Fetch at least 25 articles so filtering out betting content doesn't
    // starve smaller landing-page limits.
    const fetchLimit = Math.max(25, safeLimit);
    const res = await fetchWithTimeout(`${ESPN_NHL_BASE}/news?limit=${fetchLimit}`);
    if (!res.ok) {
      cacheLife("liveScores");
      return [];
    }
    const json = (await res.json()) as { articles?: RawEspnArticle[] };

    const items: LeagueNewsItem[] = [];
    for (const art of json.articles ?? []) {
      const headline = art.headline?.trim();
      const url = art.links?.web?.href?.trim();
      if (!headline || !url) continue;

      const summary = art.description?.trim() ?? "";
      const categoryLabels = (art.categories ?? [])
        .map((c) => c.description?.trim())
        .filter((s): s is string => Boolean(s));

      // Hard rule: never surface betting/gambling/odds articles.
      if (isGamblingContent([headline, summary, url, ...categoryLabels])) {
        continue;
      }

      const tags = categoryLabels
        .filter((label) => label.toLowerCase() !== "nhl")
        .slice(0, 2);

      items.push({
        id: `espn-${art.dataSourceIdentifier ?? art.id ?? headline.slice(0, 24)}`,
        headline,
        summary,
        published: art.published ?? "",
        url,
        imageUrl: art.images?.[0]?.url ?? null,
        source: "ESPN",
        tags,
      });
    }
    items.sort((a, b) => {
      const ta = Date.parse(a.published);
      const tb = Date.parse(b.published);
      const validA = Number.isFinite(ta) ? ta : 0;
      const validB = Number.isFinite(tb) ? tb : 0;
      return validB - validA;
    });

    cacheLife("leagueData");
    return items.slice(0, safeLimit);
  } catch {
    cacheLife("liveScores");
    return [];
  }
}
