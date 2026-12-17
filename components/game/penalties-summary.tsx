"use client";
import { jersey } from "@/lib/jersey";
import { formatPeriodLabel } from "@/lib/gameStatus";
import type {
  NhlPenaltyItem,
  NhlPenaltyPeriodBlock,
  NhlPenaltyPlayerRef,
} from "@/lib/nhl";

function formatPeriodHeading(
  block: NhlPenaltyPeriodBlock,
  idx: number,
): string {
  return formatPeriodLabel(block.periodDescriptor, idx + 1, "long");
}

function formatPlayerRef(ref?: NhlPenaltyPlayerRef): string {
  if (!ref) return "";
  const name =
    `${ref.firstName?.default ?? ""} ${ref.lastName?.default ?? ""}`.trim();
  if (!name) return "";
  return ref.sweaterNumber != null ? `${name} (#${ref.sweaterNumber})` : name;
}

function formatInfraction(raw?: string): string {
  if (!raw) return "Penalty";
  return raw.replaceAll("-", " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getPenaltyTeamAbbrev(item: NhlPenaltyItem): string {
  if (!item.teamAbbrev) return "";
  if (typeof item.teamAbbrev === "string") return item.teamAbbrev.toUpperCase();
  return (item.teamAbbrev.default ?? "").toUpperCase();
}

export function PenaltiesSummary({
  penalties = [],
}: {
  penalties?: NhlPenaltyPeriodBlock[];
}) {
  const nonEmpty = penalties.filter((p) => (p.penalties?.length ?? 0) > 0);
  if (nonEmpty.length === 0) return null;

  return (
    <section className="mc-penalties">
      <h2>
        Penalties{" "}
        <span>
          {nonEmpty.reduce((n, b) => n + (b.penalties?.length ?? 0), 0)}
        </span>
      </h2>
      {nonEmpty.map((b, i) => (
        <div key={i}>
          <h3>{formatPeriodHeading(b, i)}</h3>
          {b.penalties?.map((p, j) => {
            const team = getPenaltyTeamAbbrev(p);
            const drawn = formatPlayerRef(p.drawnBy);
            return (
              <div className="mc-call" key={j} style={jersey(team)}>
                <div className="mc-stamp">
                  <b>{p.timeInPeriod ?? "–"}</b>
                  <small>{team}</small>
                </div>
                <div>
                  <b>{formatInfraction(p.descKey)}</b>
                  <p>
                    {formatPlayerRef(p.committedByPlayer) ||
                      p.servedBy?.default ||
                      team}
                    {drawn && " against " + drawn}
                  </p>
                </div>
                <strong>
                  {p.duration != null ? p.duration + " min" : p.type}
                </strong>
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
}
