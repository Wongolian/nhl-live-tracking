"use client";

import { Alert, Modal, Skeleton, Spinner, Tabs } from "@heroui/react";
import useSWR from "swr";
import { gameDetailsKey } from "../../lib/cacheKeys";
import { jsonFetcher } from "../../lib/fetcher";
import ModalGameHeader from "./ModalGameHeader";
import TeamStatsComparison from "./TeamStatsComparison";
import SkaterStatsTable from "./SkaterStatsTable";
import GoalieStatsTable from "./GoalieStatsTable";
import MatchupPreview from "./MatchupPreview";
import ModalScoringSummary from "./ModalScoringSummary";

export default function GameDetailModal({ gameId, gameInfo, isOpen, onClose }) {
  const { data, error, isLoading } = useSWR(
    isOpen && gameId ? gameDetailsKey(gameId) : null,
    jsonFetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 5000,
      refreshInterval: (latestData) => {
        const state =
          latestData?.boxscore?.gameState ??
          latestData?.landing?.gameState ??
          gameInfo?.gameState;
        return state === "LIVE" || state === "CRIT" ? 15000 : 0;
      },
    }
  );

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

  const boxscoreTables = boxscore ? (
    <div className="space-y-5 min-w-0">
      <section className="space-y-2">
        <h3 className="text-xs font-semibold text-muted">Forwards</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <SkaterStatsTable
            title={`${away?.abbrev} forwards`}
            skaters={awayStats?.forwards}
            teamAbbrev={away?.abbrev}
          />
          <SkaterStatsTable
            title={`${home?.abbrev} forwards`}
            skaters={homeStats?.forwards}
            teamAbbrev={home?.abbrev}
          />
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold text-muted">Defence</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <SkaterStatsTable
            title={`${away?.abbrev} defence`}
            skaters={awayStats?.defense}
            teamAbbrev={away?.abbrev}
          />
          <SkaterStatsTable
            title={`${home?.abbrev} defence`}
            skaters={homeStats?.defense}
            teamAbbrev={home?.abbrev}
          />
        </div>
      </section>

      {(awayGoalies.length > 0 || homeGoalies.length > 0) && (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-muted">Goalies</h3>
          <div className="space-y-3">
            <GoalieStatsTable
              title={`${away?.abbrev} goalies`}
              goalies={awayGoalies}
              teamAbbrev={away?.abbrev}
            />
            <GoalieStatsTable
              title={`${home?.abbrev} goalies`}
              goalies={homeGoalies}
              teamAbbrev={home?.abbrev}
            />
          </div>
        </section>
      )}
    </div>
  ) : null;

  const scoringSummary = (
    <ModalScoringSummary
      landing={landing}
      fallbackGoals={gameInfo?.goals ?? []}
      awayTeam={away}
      homeTeam={home}
    />
  );

  const teamStats = boxscore ? (
    <TeamStatsComparison
      awayTeam={away}
      homeTeam={home}
      awayStats={awayStats}
      homeStats={homeStats}
    />
  ) : null;

  return (
    <Modal.Backdrop
      variant="blur"
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose?.();
      }}
    >
      <Modal.Container
        size="cover"
        scroll="inside"
        className="mx-auto w-full max-w-6xl p-1.5 sm:p-6"
      >
        <Modal.Dialog
          aria-label="Game details"
          className="h-auto max-h-[92dvh] w-full max-w-6xl gap-3 p-3 sm:gap-4 sm:p-6"
        >
          <Modal.Header className="min-w-0">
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
          </Modal.Header>

          <Modal.Body className="min-w-0 space-y-4 sm:space-y-5 text-foreground">
            {isLoading && (
              <div className="space-y-4 py-4">
                <div className="flex items-center justify-center gap-2 text-xs text-muted">
                  <Spinner size="sm" />
                  <span>Loading game details…</span>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_0.9fr] gap-4">
                  <div className="space-y-3">
                    <Skeleton className="h-44 rounded-2xl" />
                    <Skeleton className="h-56 rounded-2xl" />
                  </div>
                  <Skeleton className="h-72 rounded-2xl" />
                </div>
              </div>
            )}

            {error && (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>Unable to load game details</Alert.Title>
                  <Alert.Description>
                    Could not load game details for this matchup.
                  </Alert.Description>
                </Alert.Content>
              </Alert>
            )}

            {!isLoading && !error && isUpcoming && landing?.matchup && (
              <MatchupPreview
                landing={landing}
                awayTeam={away}
                homeTeam={home}
              />
            )}

            {!isLoading && !error && !isUpcoming && (boxscore || landing) && (
              <>
                {/* Mobile / Tablet Tabs: jump directly to Scoring, Team stats, or Boxscore */}
                <div className="min-w-0 lg:hidden">
                  <Tabs defaultSelectedKey="scoring" className="w-full">
                    <Tabs.ListContainer className="w-full">
                      <Tabs.List
                        aria-label="Game detail sections"
                        className="w-full"
                      >
                        <Tabs.Tab id="scoring" className="flex-1 px-2 text-xs whitespace-nowrap">
                          Scoring
                          <Tabs.Indicator />
                        </Tabs.Tab>
                        {boxscore && (
                          <Tabs.Tab id="team-stats" className="flex-1 px-2 text-xs whitespace-nowrap">
                            Team stats
                            <Tabs.Indicator />
                          </Tabs.Tab>
                        )}
                        {boxscore && (
                          <Tabs.Tab id="boxscore" className="flex-1 px-2 text-xs whitespace-nowrap">
                            Boxscore
                            <Tabs.Indicator />
                          </Tabs.Tab>
                        )}
                      </Tabs.List>
                    </Tabs.ListContainer>

                    <Tabs.Panel id="scoring" className="pt-3">
                      {scoringSummary}
                    </Tabs.Panel>
                    {boxscore && (
                      <Tabs.Panel id="team-stats" className="pt-3">
                        {teamStats}
                      </Tabs.Panel>
                    )}
                    {boxscore && (
                      <Tabs.Panel id="boxscore" className="pt-3">
                        {boxscoreTables}
                      </Tabs.Panel>
                    )}
                  </Tabs>
                </div>

                {/* Desktop 2-Column Layout */}
                <div className="hidden lg:grid lg:grid-cols-[1.45fr_0.9fr] gap-4 items-start">
                  <div className="space-y-5 min-w-0">
                    {teamStats}
                    {boxscoreTables}
                  </div>
                  <div className="sticky top-0">{scoringSummary}</div>
                </div>
              </>
            )}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
