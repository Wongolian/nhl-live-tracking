"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import useSWR from "swr";
import { playByPlayKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { jersey } from "@/lib/jersey";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPeriodLabel } from "@/lib/gameStatus";
import { getGoalScorerName, getGoalTeamAbbrev } from "@/lib/game-helpers";
import type {
  NhlGoal,
  NhlLandingResponse,
  NhlPlayByPlayResponse,
  NhlScoringPeriodBlock,
  NhlTeamSummary,
} from "@/lib/nhl";
import { GoalClipDialog } from "./goal-clip-dialog";

const GoalSequenceVisualizer = dynamic(
  () =>
    import("./goal-sequence-visualizer").then((m) => m.GoalSequenceVisualizer),
  {
    ssr: false,
    loading: () => <Skeleton className="h-64 w-full rounded-xl" />,
  },
);

function getPeriodHeading(
  periodBlock: NhlScoringPeriodBlock,
  fallbackIndex: number,
): string {
  return formatPeriodLabel(
    periodBlock.periodDescriptor,
    fallbackIndex + 1,
    "long",
  );
}

function groupFallbackGoals(goals: NhlGoal[] = []): NhlScoringPeriodBlock[] {
  const map = new Map<string, NhlScoringPeriodBlock>();
  for (const g of goals) {
    const pType = g.periodDescriptor?.periodType;
    const pNum = g.periodDescriptor?.number ?? g.period ?? 1;
    const key =
      pType === "SO" ? "SO" : pType === "OT" ? `OT-${pNum}` : `P-${pNum}`;
    if (!map.has(key)) {
      map.set(key, {
        periodDescriptor: {
          number: pNum,
          periodType: pType ?? (pNum === 4 ? "OT" : pNum === 5 ? "SO" : "REG"),
        },
        goals: [],
      });
    }
    map.get(key)!.goals!.push(g);
  }
  return Array.from(map.values());
}

function formatShotLabel(raw?: string): string {
  if (!raw) return "—";
  return raw.replaceAll("-", " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

interface ScoringSummaryProps {
  gameId?: string | number;
  landing?: NhlLandingResponse | null;
  fallbackGoals?: NhlGoal[];
  awayTeam?: NhlTeamSummary | null;
  homeTeam?: NhlTeamSummary | null;
}

export function ScoringSummary({
  gameId,
  landing,
  fallbackGoals = [],
  awayTeam,
  homeTeam,
}: ScoringSummaryProps) {
  const [period, setPeriod] = useState(-1);
  const periods: NhlScoringPeriodBlock[] =
    landing?.summary?.scoring && landing.summary.scoring.length > 0
      ? landing.summary.scoring
      : groupFallbackGoals(fallbackGoals);

  const selected = period < periods.length ? period : -1;
  const count = periods.reduce((sum, b) => sum + (b.goals?.length ?? 0), 0);
  return (
    <section className="mc-events">
      <header>
        <h2>
          Goals <span>{count}</span>
        </h2>
        {periods.length > 1 && (
          <div role="group" aria-label="Scoring period">
            <button
              aria-pressed={selected === -1}
              onClick={() => setPeriod(-1)}
            >
              All
            </button>
            {periods.map((b, i) => (
              <button
                key={i}
                aria-pressed={selected === i}
                onClick={() => setPeriod(i)}
              >
                {formatPeriodLabel(b.periodDescriptor, i + 1)}
              </button>
            ))}
          </div>
        )}
      </header>
      {!count && <p className="mc-muted">No goals yet.</p>}
      {periods.map((b, i) => {
        if (!count || (selected !== -1 && selected !== i)) return null;
        const goals = b.goals ?? [];
        if (!goals.length && selected === -1) return null;
        return (
          <div key={i} className="mc-period">
            <h3>{getPeriodHeading(b, i)}</h3>
            {!goals.length && (
              <p className="mc-muted">No goals in this period.</p>
            )}
            {goals.map((g, j) => {
              const code = getGoalTeamAbbrev(g);
              const scorer =
                g.firstName?.default && g.lastName?.default
                  ? g.firstName.default + " " + g.lastName.default
                  : (getGoalScorerName(g) ?? "Goal");
              const assists = g.assists
                ?.map((a) => {
                  const label = a.name?.default ?? a.playerName?.default;
                  return label
                    ? label +
                        (a.assistsToDate != null
                          ? " (" + a.assistsToDate + ")"
                          : "")
                    : null;
                })
                .filter(Boolean)
                .join(" · ");
              const tag =
                g.strength && g.strength !== "ev"
                  ? g.strength.toUpperCase()
                  : g.goalModifier === "empty-net"
                    ? "EN"
                    : null;
              return (
                <article
                  key={g.eventId ?? j}
                  className="mc-goal"
                  style={jersey(code)}
                >
                  <div className="mc-stamp">
                    <b>{g.timeInPeriod ?? "–"}</b>
                    <small>{code}</small>
                  </div>
                  <Avatar>
                    <AvatarImage src={g.headshot ?? g.playerHeadshot} alt="" />
                    <AvatarFallback>{code}</AvatarFallback>
                  </Avatar>
                  <div className="mc-author">
                    <h4>
                      {g.playerId ? (
                        <Link prefetch={false} href={"/player/" + g.playerId}>
                          {scorer}
                        </Link>
                      ) : (
                        scorer
                      )}{" "}
                      {g.goalsToDate != null && (
                        <small>({g.goalsToDate})</small>
                      )}
                    </h4>
                    <p>{assists || "Unassisted"}</p>
                    {(tag || g.shotType) && (
                      <small>
                        {[tag, g.shotType && formatShotLabel(g.shotType)]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    )}
                  </div>
                  <div className="mc-result">
                    {g.awayScore != null && g.homeScore != null && (
                      <b
                        aria-label={
                          awayTeam?.abbrev +
                          " " +
                          g.awayScore +
                          ", " +
                          homeTeam?.abbrev +
                          " " +
                          g.homeScore
                        }
                      >
                        {g.awayScore}–{g.homeScore}
                      </b>
                    )}
                    <GoalClipDialog goal={g} variant="circle" />
                  </div>
                  {!!g.eventId && (
                    <Replay
                      gameId={gameId ?? landing?.id}
                      goal={g}
                      scorer={scorer}
                    />
                  )}
                </article>
              );
            })}
          </div>
        );
      })}
    </section>
  );
}
function Replay({
  gameId,
  goal,
  scorer,
}: {
  gameId?: string | number;
  goal: NhlGoal;
  scorer: string;
}) {
  const [open, setOpen] = useState(false);
  const { data } = useSWR<NhlPlayByPlayResponse>(
    open && gameId ? playByPlayKey(gameId) : null,
    jsonFetcher,
    { revalidateOnFocus: false, dedupingInterval: 15000 },
  );
  if (!gameId) return null;
  return (
    <div className="mc-replay">
      <button
        type="button"
        aria-expanded={open}
        aria-label={"2D Goal Replay for " + scorer}
        onClick={() => setOpen((v) => !v)}
      >
        2D Goal Replay{" "}
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {open && (
        <GoalSequenceVisualizer gameId={gameId} goal={goal} playByPlay={data} />
      )}
    </div>
  );
}
