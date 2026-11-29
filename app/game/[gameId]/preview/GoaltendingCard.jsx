"use client";

import { Avatar, Card, Separator } from "@heroui/react";

function formatSvPct(pct) {
  if (pct == null || Number.isNaN(Number(pct))) return "—";
  const num = Number(pct);
  if (num >= 1) return "1.000";
  return `.${Math.round(num * 1000)
    .toString()
    .padStart(3, "0")}`;
}

function formatGaa(gaa) {
  if (gaa == null || Number.isNaN(Number(gaa))) return "—";
  return Number(gaa).toFixed(2);
}

function GoalieStatStrip({ record, gaa, svPct, shutouts, bold = false }) {
  const valClass = bold
    ? "font-bold tabular-nums text-foreground"
    : "font-medium tabular-nums text-foreground";

  return (
    <div className="grid grid-cols-4 gap-1 rounded-xl bg-surface-secondary px-2 py-1.5 text-center sm:contents sm:bg-transparent sm:p-0">
      <div className="text-center">
        <div className={valClass}>{record ?? "—"}</div>
        <div className="text-[10px] text-muted sm:hidden">W-L-OT</div>
      </div>
      <div className="text-center">
        <div className={valClass}>{gaa}</div>
        <div className="text-[10px] text-muted sm:hidden">GAA</div>
      </div>
      <div className="text-center">
        <div className={valClass}>{svPct}</div>
        <div className="text-[10px] text-muted sm:hidden">SV%</div>
      </div>
      <div className="text-center">
        <div className={valClass}>{shutouts ?? 0}</div>
        <div className="text-[10px] text-muted sm:hidden">SO</div>
      </div>
    </div>
  );
}

function TeamGoalieBlock({ team, block }) {
  if (!block) return null;
  const totals = block.teamTotals;
  const leaders = block.leaders ?? [];

  return (
    <div className="space-y-3">
      <div className="space-y-1.5 text-xs sm:grid sm:grid-cols-[1fr_repeat(4,minmax(56px,auto))] sm:items-center sm:gap-2 sm:space-y-0">
        <div className="flex min-w-0 items-center gap-2">
          <Avatar size="sm" className="shrink-0 bg-surface-secondary">
            <Avatar.Image src={team?.logo} alt={team?.abbrev} />
            <Avatar.Fallback>{team?.abbrev}</Avatar.Fallback>
          </Avatar>
          <span className="truncate font-semibold text-foreground">
            {team?.commonName?.default}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-xl bg-surface-secondary px-2 py-1.5 text-center sm:contents sm:bg-transparent sm:p-0">
          <div className="text-center">
            <div className="font-bold tabular-nums text-foreground">
              {totals?.record ?? "—"}
            </div>
            <div className="text-[10px] text-muted">W-L-OT</div>
          </div>
          <div className="text-center">
            <div className="font-bold tabular-nums text-foreground">
              {formatGaa(totals?.gaa)}
            </div>
            <div className="text-[10px] text-muted">GAA</div>
          </div>
          <div className="text-center">
            <div className="font-bold tabular-nums text-foreground">
              {formatSvPct(totals?.savePctg)}
            </div>
            <div className="text-[10px] text-muted">SV%</div>
          </div>
          <div className="text-center">
            <div className="font-bold tabular-nums text-foreground">
              {totals?.shutouts ?? 0}
            </div>
            <div className="text-[10px] text-muted">SO</div>
          </div>
        </div>
      </div>

      <div className="space-y-2.5 sm:space-y-2 sm:pl-1">
        {leaders.map((g) => (
          <div
            key={g.playerId}
            className="space-y-1.5 text-xs sm:grid sm:grid-cols-[1fr_repeat(4,minmax(56px,auto))] sm:items-center sm:gap-2 sm:space-y-0"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar size="sm" className="shrink-0 bg-surface-secondary">
                <Avatar.Image
                  src={g.headshot}
                  alt={g.name?.default}
                  loading="lazy"
                />
                <Avatar.Fallback>{team?.abbrev}</Avatar.Fallback>
              </Avatar>
              <div className="min-w-0">
                <div className="truncate font-medium text-foreground">
                  {g.name?.default}
                </div>
                <div className="text-[11px] tabular-nums text-muted">
                  #{g.sweaterNumber}
                </div>
              </div>
            </div>

            <GoalieStatStrip
              record={g.record}
              gaa={formatGaa(g.gaa)}
              svPct={formatSvPct(g.savePctg)}
              shutouts={g.shutouts}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function GoaltendingCard({
  goalieComparison,
  awayTeam,
  homeTeam,
}) {
  if (!goalieComparison) return null;

  return (
    <Card className="gap-3.5">
      <Card.Header>
        <Card.Title className="text-base font-semibold tracking-tight">
          Goaltending
        </Card.Title>
        <Card.Description className="text-xs">Regular season</Card.Description>
      </Card.Header>

      <Card.Content className="gap-3.5">
        <TeamGoalieBlock team={awayTeam} block={goalieComparison.awayTeam} />
        <Separator />
        <TeamGoalieBlock team={homeTeam} block={goalieComparison.homeTeam} />
      </Card.Content>
    </Card>
  );
}
