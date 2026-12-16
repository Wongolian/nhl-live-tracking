import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

import type {
  FantasyCategoryKey,
  LeagueScoringProfile,
  WatchedPlayer,
} from "@/lib/watchlist";

export interface WidgetSyncPayload {
  watchlist: WatchedPlayer[];
  categories: FantasyCategoryKey[] | null;
  scoringProfile: LeagueScoringProfile | null;
  favoriteTeam: string | null;
  updatedAt: string | null;
  storage?: "redis" | "local";
}

const EMPTY_PAYLOAD: WidgetSyncPayload = {
  watchlist: [],
  categories: null,
  scoringProfile: null,
  favoriteTeam: null,
  updatedAt: null,
};

function resolveSyncKey(request: Request): string {
  const raw = new URL(request.url).searchParams.get("key")?.trim() ?? "";
  return /^[a-zA-Z0-9_-]{1,40}$/.test(raw) ? raw : "default";
}

function getLocalSyncPath(syncKey: string): string {
  return path.join(os.tmpdir(), `nhl-live-widget-sync-${syncKey}.json`);
}

function getRedisConfig(): { url: string; token: string } | null {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ??
    process.env.KV_REST_API_URL ??
    ""
  ).replace(/\/+$/, "");
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ??
    process.env.KV_REST_API_TOKEN ??
    "";
  return url && token ? { url, token } : null;
}

function sanitizeWatchlist(raw: unknown): WatchedPlayer[] {
  if (!Array.isArray(raw)) return [];
  const result: WatchedPlayer[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === "string" ? rec.id.trim() : "";
    const name = typeof rec.name === "string" ? rec.name.trim() : "";
    const teamAbbrev =
      typeof rec.teamAbbrev === "string"
        ? rec.teamAbbrev.trim().toUpperCase()
        : "";
    const position =
      typeof rec.position === "string"
        ? rec.position.trim().toUpperCase()
        : "";
    const headshot =
      typeof rec.headshot === "string" && rec.headshot.trim()
        ? rec.headshot.trim()
        : undefined;
    const lineupSlot =
      typeof rec.lineupSlot === "string" && rec.lineupSlot.trim()
        ? rec.lineupSlot.trim().toUpperCase()
        : undefined;
    const slotGroup =
      rec.slotGroup === "active" ||
      rec.slotGroup === "bench" ||
      rec.slotGroup === "ir"
        ? rec.slotGroup
        : undefined;
    if (!id || !name) continue;
    result.push({
      id,
      name,
      teamAbbrev,
      position,
      ...(headshot ? { headshot } : {}),
      ...(lineupSlot ? { lineupSlot } : {}),
      ...(slotGroup ? { slotGroup } : {}),
    });
    if (result.length >= 24) break;
  }
  return result;
}

function sanitizeCategories(raw: unknown): FantasyCategoryKey[] | null {
  if (!Array.isArray(raw)) return null;
  const cleaned = raw.filter(
    (item): item is FantasyCategoryKey =>
      typeof item === "string" && item.trim().length > 0
  );
  return cleaned.length > 0 ? cleaned.slice(0, 16) : null;
}

function sanitizeScoringProfile(raw: unknown): LeagueScoringProfile | null {
  if (!raw || typeof raw !== "object") return null;
  const rec = raw as Record<string, unknown>;
  const leagueName =
    typeof rec.leagueName === "string" ? rec.leagueName.trim() : "ESPN League";
  if (!rec.weights || typeof rec.weights !== "object") return null;
  const weights: Record<string, number> = {};
  for (const [k, v] of Object.entries(rec.weights as Record<string, unknown>)) {
    if (typeof v === "number" && Number.isFinite(v)) {
      weights[k] = v;
    }
  }
  const teamName =
    typeof rec.teamName === "string" && rec.teamName.trim()
      ? rec.teamName.trim()
      : undefined;
  const seasonPoints =
    typeof rec.seasonPoints === "number" && Number.isFinite(rec.seasonPoints)
      ? rec.seasonPoints
      : undefined;
  const rank =
    typeof rec.rank === "number" && Number.isFinite(rec.rank)
      ? rec.rank
      : undefined;
  const teamCount =
    typeof rec.teamCount === "number" && Number.isFinite(rec.teamCount)
      ? rec.teamCount
      : undefined;
  return {
    leagueName,
    weights,
    ...(teamName ? { teamName } : {}),
    ...(seasonPoints != null ? { seasonPoints } : {}),
    ...(rank != null ? { rank } : {}),
    ...(teamCount != null ? { teamCount } : {}),
  };
}

function sanitizeFavoriteTeam(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().toUpperCase();
  return /^[A-Z]{2,4}$/.test(trimmed) ? trimmed : null;
}

function normalizePayload(
  parsed: Partial<WidgetSyncPayload> | null | undefined
): WidgetSyncPayload {
  if (!parsed || typeof parsed !== "object") return EMPTY_PAYLOAD;
  return {
    watchlist: sanitizeWatchlist(parsed.watchlist),
    categories: sanitizeCategories(parsed.categories),
    scoringProfile: sanitizeScoringProfile(parsed.scoringProfile),
    favoriteTeam: sanitizeFavoriteTeam(parsed.favoriteTeam),
    updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
  };
}

async function readStoredPayload(syncKey: string): Promise<WidgetSyncPayload> {
  const redis = getRedisConfig();
  if (redis) {
    try {
      const res = await fetch(
        `${redis.url}/get/${encodeURIComponent(`nhl-widget-sync:${syncKey}`)}`,
        {
          headers: { Authorization: `Bearer ${redis.token}` },
          cache: "no-store",
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { result?: string | null };
        if (typeof data.result === "string" && data.result) {
          return normalizePayload(
            JSON.parse(data.result) as Partial<WidgetSyncPayload>
          );
        }
      }
      return EMPTY_PAYLOAD;
    } catch {
      return EMPTY_PAYLOAD;
    }
  }

  try {
    const raw = await fs.readFile(getLocalSyncPath(syncKey), "utf8");
    return normalizePayload(JSON.parse(raw) as Partial<WidgetSyncPayload>);
  } catch {
    return EMPTY_PAYLOAD;
  }
}

async function writeStoredPayload(
  syncKey: string,
  payload: WidgetSyncPayload
): Promise<void> {
  const serialized = JSON.stringify(payload);
  const redis = getRedisConfig();
  if (redis) {
    const res = await fetch(
      `${redis.url}/set/${encodeURIComponent(`nhl-widget-sync:${syncKey}`)}?EX=2592000`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redis.token}`,
          "Content-Type": "application/json",
        },
        body: serialized,
        cache: "no-store",
      }
    );
    if (!res.ok) {
      throw new Error(`Upstash Redis write failed (HTTP ${res.status})`);
    }
    return;
  }

  const targetPath = getLocalSyncPath(syncKey);
  const tempPath = `${targetPath}.${process.pid}.tmp`;
  await fs.writeFile(tempPath, serialized, "utf8");
  await fs.rename(tempPath, targetPath);
}

export async function GET(request: Request) {
  const syncKey = resolveSyncKey(request);
  const payload = await readStoredPayload(syncKey);
  return NextResponse.json(
    {
      ...payload,
      storage: getRedisConfig() ? "redis" : "local",
    },
    {
      headers: { "Cache-Control": "no-store" },
    }
  );
}

export async function POST(request: Request) {
  const syncKey = resolveSyncKey(request);
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid widget sync payload" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const existing = await readStoredPayload(syncKey);
    const incomingWatchlist =
      "watchlist" in body ? sanitizeWatchlist(body.watchlist) : null;
    const forceClear = body.forceClear === true;

    const nextPayload: WidgetSyncPayload = {
      watchlist:
        incomingWatchlist !== null
          ? incomingWatchlist.length > 0 ||
            existing.watchlist.length === 0 ||
            forceClear
            ? incomingWatchlist
            : existing.watchlist
          : existing.watchlist,
      categories:
        "categories" in body
          ? sanitizeCategories(body.categories)
          : existing.categories,
      scoringProfile:
        "scoringProfile" in body
          ? sanitizeScoringProfile(body.scoringProfile)
          : existing.scoringProfile,
      favoriteTeam:
        "favoriteTeam" in body
          ? sanitizeFavoriteTeam(body.favoriteTeam)
          : existing.favoriteTeam,
      updatedAt: new Date().toISOString(),
    };

    await writeStoredPayload(syncKey, nextPayload);

    return NextResponse.json(
      {
        ...nextPayload,
        storage: getRedisConfig() ? "redis" : "local",
      },
      {
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to persist widget sync state" },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
