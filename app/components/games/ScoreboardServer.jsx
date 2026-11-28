import { SWRConfig } from "swr";
import ScoreboardLive from "./ScoreboardLive";

const SCORE_URL = "https://api-web.nhle.com/v1/score/now";

async function getInitialScores() {
  const res = await fetch(SCORE_URL, { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Failed to fetch initial NHL scores");
  }
  return res.json();
}

export default async function ScoreboardServer() {
  const initialData = await getInitialScores();

  return (
    <SWRConfig value={{ fallback: { [SCORE_URL]: initialData } }}>
      <ScoreboardLive url={SCORE_URL} />
    </SWRConfig>
  );
}