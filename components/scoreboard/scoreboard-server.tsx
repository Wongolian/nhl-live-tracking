import { SWRConfig } from "swr";
import { DATE_REGEX, scoresKey } from "@/lib/cacheKeys";
import { fetchNhlScores } from "@/lib/nhl";
import { ScoreboardClient } from "./scoreboard-client";

export async function ScoreboardServer({
  searchParams,
}: Pick<PageProps<"/">, "searchParams">) {
  const { date } = await searchParams;
  const day = typeof date === "string" && DATE_REGEX.test(date) ? date : null;
  const scores = await fetchNhlScores(day).catch(() => null);
  const fallback = scores ? { [scoresKey(day)]: scores } : {};
  return (
    <SWRConfig value={{ fallback }}>
      <ScoreboardClient />
    </SWRConfig>
  );
}
