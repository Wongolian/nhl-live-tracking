import { cacheLife } from "next/cache";
import { getCurrentNhlSeasonId } from "@/lib/schedule-strength";
import { NHL_STATS_REST_BASE, NhlApiError, fetchWithTimeout } from "./client";
import { fetchNhlPlayerHeader, fetchNhlPlayerSeasons } from "./player";

type Role = "skater" | "goalie";
type Row = Record<string, unknown> & { playerId: number; seasonId: number };
type Page = { data: Row[]; total: number };
type Range = {
  role: Role;
  gameType: 2 | 3;
  first: number;
  last: number;
  name?: string;
};

const PAGE_SIZE = 100;
const SORT = encodeURIComponent(
  JSON.stringify([{ property: "playerId", direction: "ASC" }]),
);

// Only cold page loads use these slots. Keep simultaneous profile and
// comparison requests from starting every league report at once.
let active = 0;
let retryAt = 0;
const waiting: (() => void)[] = [];

async function requestPage(url: string) {
  if (active >= 4) {
    if (waiting.length >= 64) throw new NhlApiError("Report queue busy", 503);
    await new Promise<void>((resolve, reject) => {
      const start = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        const index = waiting.indexOf(start);
        if (index >= 0) waiting.splice(index, 1);
        reject(new NhlApiError("Report queue timeout", 503));
      }, 8000);
      waiting.push(start);
    });
  } else {
    active++;
  }
  try {
    if (Date.now() < retryAt)
      throw new NhlApiError("NHL reports rate limited", 429);
    const response = await fetchWithTimeout(url);
    if (response.status === 429) {
      const retry = response.headers.get("retry-after") ?? "";
      const seconds = Number(retry);
      const until =
        seconds > 0 ? Date.now() + seconds * 1000 : Date.parse(retry);
      retryAt = Math.max(
        retryAt,
        until > Date.now() ? until : Date.now() + 60_000,
      );
    }
    if (!response.ok)
      throw new NhlApiError("NHL report unavailable", response.status);
    const result: Page = await response.json();
    if (!Array.isArray(result.data) || !Number.isInteger(result.total))
      throw new NhlApiError("Invalid NHL report");
    return result;
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }
}

// NHL Stats requires a different filter order for each role.
function reportExpression({ role, gameType, first, last, name }: Range) {
  const filters = [
    `gameTypeId=${gameType}`,
    `seasonId<=${last}`,
    `seasonId>=${first}`,
  ];
  if (name) {
    filters.splice(
      role === "goalie" ? 1 : 3,
      0,
      `${role}FullName likeIgnoreCase "%${name}%"`,
    );
  }
  return filters.join(" and ");
}

async function reportPage(
  range: Range,
  report: string,
  page: number,
): Promise<Page> {
  "use cache";
  if (range.last < getCurrentNhlSeasonId()) cacheLife("completed");
  else cacheLife({ stale: 60, revalidate: 60, expire: 660 });

  const { role } = range;
  const expression = encodeURIComponent(reportExpression(range));
  return requestPage(
    `${NHL_STATS_REST_BASE}/${role}/${report}?isAggregate=false&isGame=false&sort=${SORT}&start=${page * PAGE_SIZE}&limit=${PAGE_SIZE}&cayenneExp=${expression}`,
  );
}

// Most reports follow the same order as summary. Use its page as a hint,
// then search independently when a report has a different player pool.
async function findRows(
  range: Range,
  report: string,
  id: number,
  deadline: number,
  hint = 0,
) {
  const read = (page: number) => {
    // Don't put deadlines in reportPage's shared cache key.
    if (Date.now() >= deadline)
      throw new NhlApiError("Report deadline exceeded", 503);
    return reportPage(range, report, page);
  };
  let index = hint;
  const { data: initial, total } = await read(index);
  let data = initial;
  const lastPage = Math.ceil(total / PAGE_SIZE) - 1;
  let low = 0;
  let high = lastPage;
  while (low <= high) {
    if (!data.length || id < data[0].playerId) high = Math.min(high, index - 1);
    else if (id > data[data.length - 1].playerId) low = index + 1;
    else {
      // A career can straddle two pages even within a short season range.
      const pages = [data];
      if (index > 0 && data[0].playerId === id)
        pages.unshift((await read(index - 1)).data);
      if (index < lastPage && data[data.length - 1].playerId === id)
        pages.push((await read(index + 1)).data);
      return { index, rows: pages.flat().filter((row) => row.playerId === id) };
    }
    if (low > high) break;
    index = Math.floor((low + high) / 2);
    data = (await read(index)).data;
  }
  return { index, rows: [] };
}

export async function fetchSeasonReports<T extends string>(
  role: Role,
  playerId: string,
  gameType: 2 | 3,
  reports: T[],
  latestOnly = false,
  unavailable = new Set<string>(),
): Promise<Record<T | "summary", Row[]>> {
  const deadline = Date.now() + 15000;
  const id = Number(playerId);
  const current = getCurrentNhlSeasonId();
  const [seasons, header] = await Promise.all([
    fetchNhlPlayerSeasons(playerId, gameType).catch(() => undefined),
    fetchNhlPlayerHeader(playerId).catch(() => null),
  ]);
  // The API caps results at 10,000 rows. Nine NHL seasons fit in each
  // range and keep page keys shared between players of different ages.
  const years = latestOnly ? 1 : 9;
  const span = years * 10001;
  const selected =
    latestOnly && seasons?.length ? [Math.max(...seasons)] : seasons;
  const ends = new Set(
    (selected ?? (latestOnly ? [current] : [])).map(
      (season) => current - Math.floor((current - season) / span) * span,
    ),
  );
  const names = ["summary", ...reports];
  const result: Record<string, Row[]> = Object.fromEntries(
    names.map((name) => [name, []]),
  );
  if (!seasons) unavailable.add("seasons");
  const firstName = header?.firstName?.default?.trim();
  const lastName = header?.lastName?.default?.trim();
  const name = firstName && lastName ? firstName + " " + lastName : "";
  // Only interpolate NHL-supplied names without expression delimiters or wildcards.
  if (selected?.length && /^[\p{L}\p{M} .’'-]+$/u.test(name)) {
    const range = {
      role,
      gameType,
      first: Math.min(...selected),
      last: Math.max(...selected),
      name,
    };
    const requested = names.filter(
      (report) =>
        report !== "shootout" || (gameType === 2 && range.last >= 20052006),
    );
    const retry = new Set<string>();
    let summaryFailed = false;
    await Promise.all(
      requested.map(async (report) => {
        try {
          const { rows } = await findRows(range, report, id, deadline);
          result[report] = rows;
        } catch (err) {
          // Never amplify timeouts, server errors or rate limits with league queries.
          if (err instanceof NhlApiError && err.status === 400)
            retry.add(report);
          else {
            unavailable.add(report);
            if (report === "summary") summaryFailed = true;
          }
        }
      }),
    );
    if (summaryFailed) return result;
    const found = new Set(result.summary.map((row) => row.seasonId));
    const complete =
      found.size === result.summary.length &&
      selected.every((year) => found.has(year));
    if (complete && !retry.size) return result;
    // Different spellings can hide an entire career or individual seasons.
    if (!complete) {
      for (const report of requested) result[report] = [];
    } else {
      reports = reports.filter((report) => retry.has(report));
      // Keep the verified named summary if fallback pages fail.
    }
  }

  // Fall back to ID-sorted league pages for missing or incompatible names.
  const summaries = await Promise.all(
    Array.from(ends, async (last) => {
      const range = {
        role,
        gameType,
        first: Math.max(19171918, last - (years - 1) * 10001),
        last,
      };
      const summary = await findRows(range, "summary", id, deadline).catch(
        () => null,
      );
      return { range, summary };
    }),
  );
  const rows = summaries.flatMap(({ summary }) => summary?.rows ?? []);
  // Never present a partial history as a career total. The profile can
  // still show v2 season totals when the league reports are incomplete.
  const found = new Set(rows.map((row) => row.seasonId));
  if (
    found.size !== rows.length ||
    selected?.some((season) => !found.has(season))
  ) {
    if (result.summary.length)
      reports.forEach((report) => unavailable.add(report));
    else unavailable.add("summary");
    return result;
  }
  if (!result.summary.length) result.summary.push(...rows);
  await Promise.all(
    summaries.map(async ({ range, summary }) => {
      if (!summary?.rows.length) return;
      await Promise.all(
        reports.map(async (report) => {
          if (
            report === "shootout" &&
            (gameType === 3 || range.last < 20052006)
          )
            return;
          const match = await findRows(
            range,
            report,
            id,
            deadline,
            summary.index,
          ).catch(() => null);
          if (match) result[report].push(...match.rows);
          else unavailable.add(report);
        }),
      );
    }),
  );
  return result;
}
