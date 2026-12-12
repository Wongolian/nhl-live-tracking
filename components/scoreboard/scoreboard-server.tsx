import { SWRConfig } from "swr";
import { DATE_REGEX, scoresKey } from "@/lib/cacheKeys";
import { fetchNhlScores } from "@/lib/nhl";
import { ScoreboardClient } from "./scoreboard-client";

interface ScoreboardServerProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export async function ScoreboardServer({
  searchParams,
}: ScoreboardServerProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const rawDate = Array.isArray(resolvedParams.date)
    ? resolvedParams.date[0]
    : resolvedParams.date;
  const initialDate = rawDate && DATE_REGEX.test(rawDate) ? rawDate : null;

  const initialData = await fetchNhlScores(initialDate);

  return (
    <SWRConfig value={{ fallback: { [scoresKey(initialDate)]: initialData } }}>
      <ScoreboardClient />
    </SWRConfig>
  );
}
