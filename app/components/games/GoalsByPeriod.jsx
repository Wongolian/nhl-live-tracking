"use client";

import ScoringInfo from "./ScoringInfo";

function formatPeriodLabel(goalsInPeriod) {
  const first = goalsInPeriod[0];
  const periodType = first?.periodDescriptor?.periodType;
  const periodNum = first?.period;

  if (periodType === "SO") return "Shootout";
  if (periodType === "OT") {
    return periodNum > 4 ? `OT ${periodNum - 3}` : "Overtime";
  }
  if (periodNum === 1) return "1st Period";
  if (periodNum === 2) return "2nd Period";
  if (periodNum === 3) return "3rd Period";
  return `Period ${periodNum}`;
}

export default function GoalsByPeriod({ goals = [] }) {
  const groupedByPeriod = goals.reduce((acc, goal) => {
    const key = goal.period ?? 0;
    if (!acc[key]) acc[key] = [];
    acc[key].push(goal);
    return acc;
  }, {});

  const sortedPeriods = Object.keys(groupedByPeriod)
    .map(Number)
    .sort((a, b) => a - b);

  if (sortedPeriods.length === 0) {
    return (
      <p className="text-xs text-neutral-500 dark:text-neutral-400 px-1 py-1">
        No goals recorded.
      </p>
    );
  }

  return (
    <div className="space-y-2.5">
      {sortedPeriods.map((periodKey) => {
        const periodGoals = groupedByPeriod[periodKey];
        return (
          <section
            key={periodKey}
            className="rounded-lg bg-neutral-50/90 dark:bg-neutral-950/60 border border-neutral-200/70 dark:border-neutral-800/80 p-2"
          >
            <div className="flex items-center justify-between mb-1.5 px-0.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                {formatPeriodLabel(periodGoals)}
              </h3>
              <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                {periodGoals.length}{" "}
                {periodGoals.length === 1 ? "goal" : "goals"}
              </span>
            </div>
            <div className="space-y-1">
              {periodGoals.map((goal, idx) => (
                <ScoringInfo
                  key={`${goal.highlightClip ?? goal.timeInPeriod}-${idx}`}
                  goalInfo={goal}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}