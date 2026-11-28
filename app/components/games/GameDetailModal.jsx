"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import ModalGameHeader from "./ModalGameHeader";
import TeamStatsComparison from "./TeamStatsComparison";
import SkaterStatsTable from "./SkaterStatsTable";
import GoalieStatsTable from "./GoalieStatsTable";
import MatchupPreview from "./MatchupPreview";
import ModalScoringSummary from "./ModalScoringSummary";

const fetcher = async (url) => {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Failed to load game details");
  }
  return res.json();
};

export default function GameDetailModal({ gameId, gameInfo, isOpen, onClose }) {
  const { data, error, isLoading } = useSWR(
    isOpen && gameId ? `/api/game/${gameId}` : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  const boxscore = data?.boxscore ?? null;
  const landing = data?.landing ?? null;

  const away = boxscore?.awayTeam ?? landing?.awayTeam ?? gameInfo?.awayTeam;
  const home = boxscore?.homeTeam ?? landing?.homeTeam ?? gameInfo?.homeTeam;

  const awayStats = boxscore?.playerByGameStats?.awayTeam;
  const homeStats = boxscore?.playerByGameStats?.homeTeam;
  const hasBoxscorePlayers = Boolean(
    awayStats?.forwards?.length ||
      awayStats?.defense?.length ||
      homeStats?.forwards?.length ||
      homeStats?.defense?.length
  );

  const awayGoalies = awayStats?.goalies ?? [];
  const homeGoalies = homeStats?.goalies ?? [];
  const isUpcoming =
    gameInfo?.gameState === "FUT" ||
    gameInfo?.gameState === "PRE" ||
    (!hasBoxscorePlayers && Boolean(landing?.matchup));

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-2.5 sm:p-5 backdrop-blur-xs"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) {
          onClose?.();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Game Details"
    >
      <div
        className="w-full max-w-6xl max-h-[90vh] overflow-y-auto rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-2xl p-4 sm:p-5 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <ModalGameHeader
          gameId={gameId}
          gameInfo={gameInfo}
          boxscore={boxscore}
          landing={landing}
          awayTeam={away}
          homeTeam={home}
          isUpcoming={isUpcoming}
          onClose={onClose}
        />

        {isLoading && (
          <div className="py-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
            Loading game details…
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-300/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
            Could not load game details for this matchup.
          </div>
        )}

        {!isLoading && !error && isUpcoming && landing?.matchup && (
          <MatchupPreview landing={landing} awayTeam={away} homeTeam={home} />
        )}

        {!isLoading && !error && !isUpcoming && (boxscore || landing) && (
          <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_0.9fr] gap-4 items-start">
            <div className="space-y-5 min-w-0">
              {boxscore && (
                <>
                  <TeamStatsComparison
                    awayTeam={away}
                    homeTeam={home}
                    awayStats={awayStats}
                    homeStats={homeStats}
                  />

                  <section className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      Forwards
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <SkaterStatsTable
                        title={`${away?.abbrev} Forwards`}
                        skaters={awayStats?.forwards}
                        teamAbbrev={away?.abbrev}
                      />
                      <SkaterStatsTable
                        title={`${home?.abbrev} Forwards`}
                        skaters={homeStats?.forwards}
                        teamAbbrev={home?.abbrev}
                      />
                    </div>
                  </section>

                  <section className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      Defence
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <SkaterStatsTable
                        title={`${away?.abbrev} Defence`}
                        skaters={awayStats?.defense}
                        teamAbbrev={away?.abbrev}
                      />
                      <SkaterStatsTable
                        title={`${home?.abbrev} Defence`}
                        skaters={homeStats?.defense}
                        teamAbbrev={home?.abbrev}
                      />
                    </div>
                  </section>

                  {(awayGoalies.length > 0 || homeGoalies.length > 0) && (
                    <section className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                        Goalies
                      </h3>
                      <div className="space-y-3">
                        <GoalieStatsTable
                          title={`${away?.abbrev} Goalies`}
                          goalies={awayGoalies}
                          teamAbbrev={away?.abbrev}
                        />
                        <GoalieStatsTable
                          title={`${home?.abbrev} Goalies`}
                          goalies={homeGoalies}
                          teamAbbrev={home?.abbrev}
                        />
                      </div>
                    </section>
                  )}
                </>
              )}
            </div>

            <div className="lg:sticky lg:top-0">
              <ModalScoringSummary
                landing={landing}
                fallbackGoals={gameInfo?.goals ?? []}
                awayTeam={away}
                homeTeam={home}
              />
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}