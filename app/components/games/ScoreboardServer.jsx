import { SWRConfig } from "swr";
import { DATE_REGEX, scoresKey } from "../../lib/cacheKeys";
import { fetchNhlScores } from "../../lib/nhl";
import ScoreboardLive from "./ScoreboardLive";

export default async function ScoreboardServer({ searchParams }) {
  const resolvedParams = searchParams ? await searchParams : {};
  const rawDate = Array.isArray(resolvedParams?.date)
    ? resolvedParams.date[0]
    : resolvedParams?.date;
  const initialDate =
    rawDate && DATE_REGEX.test(rawDate) ? rawDate : null;

  const initialData = await fetchNhlScores(initialDate);

  return (
    <SWRConfig value={{ fallback: { [scoresKey(initialDate)]: initialData } }}>
      <ScoreboardLive />
    </SWRConfig>
  );
}
