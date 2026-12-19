import { cn } from "@/lib/utils";

interface StatComparisonBarProps {
  awayValue: number;
  homeValue: number;
  awayColor: string;
  homeColor: string;
  className?: string;
}

export function StatComparisonBar({
  awayValue,
  homeValue,
  awayColor,
  homeColor,
  className,
}: StatComparisonBarProps) {
  const away = Math.max(0, Number(awayValue) || 0);
  const home = Math.max(0, Number(homeValue) || 0);
  const total = away + home;
  const awayPct = total > 0 ? Math.round((away / total) * 100) : 50;
  const homePct = 100 - awayPct;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-1.5 w-full overflow-hidden rounded-full bg-muted",
        className
      )}
    >
      <div
        className="h-full transition-colors duration-300"
        style={{
          width: `${awayPct}%`,
          backgroundColor: awayColor,
        }}
      />
      <div className="w-0.5 shrink-0 bg-card" />
      <div
        className="h-full transition-colors duration-300"
        style={{
          width: `${homePct}%`,
          backgroundColor: homeColor,
        }}
      />
    </div>
  );
}
