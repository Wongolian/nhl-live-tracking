import { getGameSortPriority } from "./gameStatus";
import type { NhlScoreboardGame } from "./nhl";

export function orderGames(
  games: NhlScoreboardGame[],
  favorite: string | null,
) {
  function pinned(game: NhlScoreboardGame) {
    return Number(
      game.homeTeam.abbrev === favorite || game.awayTeam.abbrev === favorite,
    );
  }
  return [...games].sort(
    (a, b) =>
      pinned(b) - pinned(a) ||
      getGameSortPriority(a.gameState) - getGameSortPriority(b.gameState) ||
      (a.startTimeUTC ?? "").localeCompare(b.startTimeUTC ?? "") ||
      a.id - b.id,
  );
}
