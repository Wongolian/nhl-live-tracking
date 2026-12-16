import { cn } from "@/lib/utils";

export interface ProgressProps {
  value: number;
  max?: number;
  size?: "xs" | "sm" | "md";
  indicatorColor?: string;
  ariaLabel?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ProgressProps["size"]>, string> = {
  xs: "h-1",
  sm: "h-1.5",
  md: "h-2.5",
};

/**
 * Accessible horizontal progress bar (`role="progressbar"`).
 */
export function Progress({
  value,
  max = 100,
  size = "sm",
  indicatorColor,
  ariaLabel = "Progress",
  className,
}: ProgressProps) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const pct = (clamped / safeMax) * 100;

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(clamped * 10) / 10}
      className={cn(
        "w-full overflow-hidden rounded-full bg-muted/80",
        SIZE_CLASSES[size],
        className
      )}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none",
          !indicatorColor && "bg-primary"
        )}
        style={{
          width: `${pct}%`,
          ...(indicatorColor ? { backgroundColor: indicatorColor } : {}),
        }}
      />
    </div>
  );
}
