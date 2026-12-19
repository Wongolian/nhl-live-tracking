"use client";
import { useQueryValue } from "@/lib/use-query-value";
import { jersey } from "@/lib/jersey";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  formatGaa,
  formatPct,
  formatPlusMinus,
  formatSavePct,
  formatSecondsToToi,
} from "@/lib/formatters";
import type {
  NhlGoalieLeadersResponse,
  NhlLeaderEntry,
  NhlSkaterLeadersResponse,
} from "@/lib/nhl";
import { getTeamBarColor } from "@/lib/teams";

interface Stat {
  name: string;
  rows?: NhlLeaderEntry[];
  format?: (value: number) => string;
}
const roles = ["Skaters", "Goalies"].map((value) => ({ value, label: value }));

export function LeadersClient({
  skaters: skaterFeed,
  goalies: goalieFeed,
}: {
  skaters: NhlSkaterLeadersResponse | null;
  goalies: NhlGoalieLeadersResponse | null;
}) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const skaters = skaterFeed ?? {};
  const goalies = goalieFeed ?? {};
  const [role, setRole] = useQueryValue("role",
    !skaterFeed && goalieFeed ? "Goalies" : "Skaters",
    value => roles.some(r => r.value === value),
  );
  const [metric, choose] = useQueryValue("metric", "");
  const stats: Stat[] =
    role === "Skaters"
      ? [
          { name: "Points", rows: skaters.points },
          { name: "Goals", rows: skaters.goals },
          { name: "Assists", rows: skaters.assists },
          {
            name: "Plus / minus",
            rows: skaters.plusMinus,
            format: formatPlusMinus,
          },
          { name: "Power play goals", rows: skaters.goalsPp },
          { name: "Shorthanded goals", rows: skaters.goalsSh },
          {
            name: "Faceoff wins",
            rows: skaters.faceoffLeaders,
            format: (v) => formatPct(v, 1),
          },
          {
            name: "Ice time per game",
            rows: skaters.toi,
            format: formatSecondsToToi,
          },
          { name: "Penalty minutes", rows: skaters.penaltyMins },
        ]
      : [
          { name: "Wins", rows: goalies.wins },
          {
            name: "Save percentage",
            rows: goalies.savePctg,
            format: formatSavePct,
          },
          {
            name: "Goals against average",
            rows: goalies.goalsAgainstAverage,
            format: formatGaa,
          },
          { name: "Shutouts", rows: goalies.shutouts },
        ];
  const available = stats.filter((s) => s.rows?.length);
  const active = available.find((s) => s.name === metric) ?? available[0];
  const players = active?.rows ?? [];
  const format = active?.format ?? String;
  const peak = Math.max(...players.map((p) => Math.abs(p.value)), 1);
  return (
    <div className="wrap flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>League leaders</h1>
        <SegmentedControl
          ariaLabel="Position"
          value={role}
          options={roles}
          onValueChange={(next) => {
            setRole(next);
            choose("");
          }}
        />
      </div>
      {(!skaterFeed || !goalieFeed) && (
        <div role="status" className="flex flex-wrap items-center gap-3">
          {!skaterFeed && !goalieFeed
            ? "NHL rankings"
            : !skaterFeed
              ? "Skater rankings"
              : "Goalie rankings"}{" "}
          are temporarily unavailable.
          <Button
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={() => startRefresh(() => router.refresh())}
          >
            {refreshing ? "Retrying…" : "Retry"}
          </Button>
        </div>
      )}
      <div className="filters no-scrollbar">
        {available.map((s) => (
          <button
            key={s.name}
            aria-pressed={s === active}
            onClick={() => choose(s.name)}
          >
            {s.name}
          </button>
        ))}
      </div>
      {!players.length ? (
        (role === "Skaters" ? skaterFeed : goalieFeed) && (
          <p>No rankings available.</p>
        )
      ) : (
        <div className="rankings">
          <div className="podium">
            {players.slice(0, 3).map((p, i) => (
              <Link
                key={p.id}
                prefetch={false}
                href={"/player/" + p.id}
                style={jersey(p.teamAbbrev)}
              >
                <Avatar className="size-16">
                  <AvatarImage src={p.headshot} alt="" />
                  <AvatarFallback>{p.teamAbbrev}</AvatarFallback>
                </Avatar>
                <div>
                  <small>
                    #{i + 1} &nbsp; {p.teamAbbrev} / {p.position}
                  </small>
                  <h2>
                    {p.firstName?.default} {p.lastName?.default}
                  </h2>
                </div>
                <strong>{format(p.value)}</strong>
              </Link>
            ))}
          </div>
          <Card>
            <h2 className="division-title border-b p-4">{active.name}</h2>
            {players.map((p, i) => (
              <Link
                className="rank-row"
                key={p.id}
                prefetch={false}
                href={"/player/" + p.id}
              >
                <small>{i + 1}</small>
                <b>
                  {p.firstName?.default} {p.lastName?.default}
                </b>
                <span>
                  {p.teamAbbrev}{" "}
                  {p.sweaterNumber != null && "#" + p.sweaterNumber}
                </span>
                <div>
                  <i
                    style={{
                      width: (100 * Math.abs(p.value)) / peak + "%",
                      background: getTeamBarColor(p.teamAbbrev, true),
                    }}
                  />
                </div>
                <strong>{format(p.value)}</strong>
              </Link>
            ))}
          </Card>
        </div>
      )}
    </div>
  );
}
