import { cacheLife } from "next/cache";
import {
  isGamblingContent,
  type LeagueNewsItem,
} from "@/lib/espn/nhl";
import { fetchWithTimeout } from "./client";

const NHL_FORGE_STORIES_URL =
  "https://forge-dapi.d3.nhle.com/v2/content/en-us/stories";

interface RawNhlForgeStory {
  _entityId?: string;
  slug?: string;
  headline?: string;
  title?: string;
  summary?: string;
  contentDate?: string;
  thumbnail?: {
    templateUrl?: string;
  };
  tags?: { title?: string; slug?: string }[];
}

function resolveNhlThumb(templateUrl?: string): string | null {
  if (!templateUrl) return null;
  if (templateUrl.includes("{formatInstructions}")) {
    return templateUrl.replace(
      "{formatInstructions}",
      "t_ratio16_9-size20/f_auto"
    );
  }
  return templateUrl;
}

export async function fetchNhlNews(limit = 15): Promise<LeagueNewsItem[]> {
  "use cache";

  try {
    const safeLimit = Math.max(5, Math.min(30, Math.round(limit)));
    const res = await fetchWithTimeout(
      `${NHL_FORGE_STORIES_URL}?%24limit=${safeLimit}`
    );
    if (!res.ok) {
      cacheLife("liveScores");
      return [];
    }
    const json = (await res.json()) as { items?: RawNhlForgeStory[] };

    const items: LeagueNewsItem[] = [];
    for (const story of json.items ?? []) {
      const headline = (story.headline || story.title)?.trim();
      const slug = story.slug?.trim();
      if (!headline || !slug) continue;

      const summary = story.summary?.trim() ?? "";
      const url = `https://www.nhl.com/news/${slug}`;
      const tagTitles = (story.tags ?? [])
        .map((t) => t.title?.trim())
        .filter((s): s is string => Boolean(s));

      if (isGamblingContent([headline, summary, url, ...tagTitles])) {
        continue;
      }

      items.push({
        id: `nhl-${story._entityId ?? slug}`,
        headline,
        summary,
        published: story.contentDate ?? "",
        url,
        imageUrl: resolveNhlThumb(story.thumbnail?.templateUrl),
        source: "NHL.com",
        tags: tagTitles.slice(0, 2),
      });
    }
    cacheLife("leagueData");
    return items;
  } catch {
    cacheLife("liveScores");
    return [];
  }
}

export async function fetchCombinedLeagueNews(
  limit = 24
): Promise<LeagueNewsItem[]> {
  const { fetchEspnNews } = await import("@/lib/espn/nhl");
  const [nhlStories, espnStories] = await Promise.all([
    fetchNhlNews(Math.ceil(limit * 0.6)),
    fetchEspnNews(Math.ceil(limit * 0.6)),
  ]);

  const combined = [...nhlStories, ...espnStories].sort((a, b) => {
    const tA = a.published ? Date.parse(a.published) : 0;
    const tB = b.published ? Date.parse(b.published) : 0;
    return tB - tA;
  });

  return combined.slice(0, limit);
}
