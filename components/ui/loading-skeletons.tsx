import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function LoadingRegion({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("motion-safe:animate-pulse", className)}
    >
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function Bar({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("rounded-md bg-muted", className)}
    />
  );
}

export function PageHeaderSkeleton({
  hasActions = false,
}: {
  hasActions?: boolean;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-2">
        <Bar className="h-3 w-28" />
        <Bar className="h-8 w-52 sm:w-64" />
      </div>
      {hasActions && (
        <div className="flex items-center gap-2">
          <Bar className="h-9 w-24 rounded-lg" />
          <Bar className="h-9 w-24 rounded-lg" />
        </div>
      )}
    </div>
  );
}

export function WireRailSkeleton() {
  return (
    <LoadingRegion
      label="Loading headlines and transactions"
      className="flex flex-col gap-6"
    >
      {/* Headlines skeleton */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Bar className="h-5 w-28" />
          <Bar className="h-4 w-16" />
        </div>
        <div className="overflow-hidden rounded-xl border border-border bg-card p-3">
          <Bar className="aspect-video w-full rounded-lg" />
          <div className="mt-3 space-y-2">
            <Bar className="h-3 w-32" />
            <Bar className="h-4 w-full" />
            <Bar className="h-4 w-4/5" />
          </div>
          <div className="mt-4 divide-y divide-border border-t border-border">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1 space-y-2">
                  <Bar className="h-2.5 w-24" />
                  <Bar className="h-3.5 w-full" />
                  <Bar className="h-3.5 w-3/4" />
                </div>
                <Bar className="h-12 w-16 shrink-0 rounded-md" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Transactions skeleton */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Bar className="h-5 w-32" />
          <Bar className="h-4 w-14" />
        </div>
        <div className="divide-y divide-border rounded-xl border border-border bg-card">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="flex items-start gap-3 p-3">
              <Bar className="size-8 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Bar className="h-2.5 w-28" />
                  <Bar className="h-2.5 w-10" />
                </div>
                <Bar className="h-3.5 w-full" />
                <Bar className="h-3.5 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}

export function ScoreboardSkeleton() {
  return (
    <LoadingRegion
      label="Loading NHL scoreboard"
      className="mx-auto w-full max-w-400 px-4 sm:px-6"
    >
      {/* Toolbar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <Bar className="h-3 w-28" />
          <Bar className="h-8 w-44" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {Array.from({ length: 5 }).map((_, idx) => (
            <Bar key={idx} className="h-11 w-16 rounded-xl" />
          ))}
        </div>
      </div>

      {/* Filter pills */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bar className="h-8 w-24 rounded-full" />
          <Bar className="h-8 w-16 rounded-full" />
          <Bar className="h-8 w-24 rounded-full" />
          <Bar className="h-8 w-20 rounded-full" />
        </div>
        <div className="flex items-center gap-2">
          <Bar className="h-8 w-8 rounded-full" />
          <Bar className="h-8 w-24 rounded-full" />
        </div>
      </div>

      {/* Two-column landing layout */}
      <div className="ot-layout">
        <div className="ot-main">
          {/* Featured hero carousel */}
          <Bar className="mb-6 h-[clamp(270px,24vw,420px)] w-full rounded-[20px]" />

          {/* All games header */}
          <div className="mb-3 flex items-center gap-2">
            <Bar className="h-5 w-24" />
            <Bar className="h-4 w-8" />
          </div>

          {/* Two-column fixture list */}
          <div className="ot-list" data-count={8}>
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="flex h-[112px] items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3"
              >
                <div className="flex-1 space-y-3">
                  <div className="flex items-center gap-3">
                    <Bar className="size-9 shrink-0 rounded-full" />
                    <Bar className="h-4 w-28" />
                    <Bar className="ml-auto h-5 w-6" />
                  </div>
                  <div className="flex items-center gap-3">
                    <Bar className="size-9 shrink-0 rounded-full" />
                    <Bar className="h-4 w-32" />
                    <Bar className="ml-auto h-5 w-6" />
                  </div>
                </div>
                <div className="flex w-20 shrink-0 flex-col items-center gap-1.5">
                  <Bar className="h-5 w-14 rounded-full" />
                  <Bar className="h-3 w-16" />
                </div>
                <Bar className="size-8 shrink-0 rounded-full" />
              </div>
            ))}
          </div>
        </div>

        <div className="ot-rail">
          <WireRailSkeleton />
        </div>
      </div>
    </LoadingRegion>
  );
}

export function MatchSkeleton({
  label = "Loading game center",
}: {
  label?: string;
}) {
  return (
    <LoadingRegion label={label} className="space-y-5">
      <div className="overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="grid grid-cols-3 items-center gap-4">
          <div className="flex items-center gap-3">
            <Bar className="size-12 shrink-0 rounded-full sm:size-16" />
            <div className="space-y-2">
              <Bar className="h-3 w-16" />
              <Bar className="h-5 w-24 sm:w-32" />
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            <Bar className="h-5 w-20 rounded-full" />
            <Bar className="h-10 w-28 sm:h-12 sm:w-36" />
            <Bar className="h-3 w-24" />
          </div>
          <div className="flex items-center justify-end gap-3">
            <div className="space-y-2 text-right">
              <Bar className="ml-auto h-3 w-16" />
              <Bar className="h-5 w-24 sm:w-32" />
            </div>
            <Bar className="size-12 shrink-0 rounded-full sm:size-16" />
          </div>
        </div>
        <div className="mt-5 grid grid-cols-4 gap-2 border-t border-border pt-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Bar key={idx} className="h-8 rounded-lg" />
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}

export function RinkSkeleton({
  label = "Loading shot map",
}: {
  label?: string;
}) {
  return (
    <LoadingRegion label={label} className="space-y-2">
      <div className="flex items-center justify-between">
        <Bar className="h-4 w-32" />
        <Bar className="h-4 w-24" />
      </div>
      <Bar className="aspect-[200/85] w-full rounded-2xl" />
    </LoadingRegion>
  );
}

export function MetricsSkeleton({
  count = 4,
  label = "Loading metrics",
}: {
  count?: number;
  label?: string;
}) {
  return (
    <LoadingRegion
      label={label}
      className={cn(
        "grid grid-cols-2 gap-3",
        count >= 4 ? "lg:grid-cols-4" : "sm:grid-cols-3"
      )}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="space-y-2 rounded-xl border border-border bg-card p-4"
        >
          <Bar className="h-3 w-20" />
          <Bar className="h-7 w-16" />
          <Bar className="h-2.5 w-24" />
        </div>
      ))}
    </LoadingRegion>
  );
}

export function TableSkeleton({
  rows = 8,
  cols = 6,
  label = "Loading table",
}: {
  rows?: number;
  cols?: number;
  label?: string;
}) {
  return (
    <LoadingRegion
      label={label}
      className="overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <Bar className="h-5 w-40" />
        <Bar className="h-4 w-24" />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className="grid items-center gap-3 px-4 py-3"
            style={{
              gridTemplateColumns: `minmax(120px, 1.8fr) repeat(${Math.max(1, cols - 1)}, minmax(0, 1fr))`,
            }}
          >
            <div className="flex items-center gap-2.5">
              <Bar className="size-6 shrink-0 rounded-full" />
              <Bar className="h-4 w-28" />
            </div>
            {Array.from({ length: Math.max(1, cols - 1) }).map((_, colIdx) => (
              <Bar key={colIdx} className="ml-auto h-4 w-10" />
            ))}
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

export function ListSkeleton({
  rows = 6,
  label = "Loading list",
  withAvatar = true,
}: {
  rows?: number;
  label?: string;
  withAvatar?: boolean;
}) {
  return (
    <LoadingRegion
      label={label}
      className="divide-y divide-border rounded-xl border border-border bg-card"
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-3 px-4 py-3.5">
          {withAvatar && <Bar className="size-10 shrink-0 rounded-full" />}
          <div className="min-w-0 flex-1 space-y-2">
            <Bar className="h-4 w-3/4" />
            <Bar className="h-3 w-1/2" />
          </div>
          <Bar className="h-6 w-14 shrink-0 rounded-md" />
        </div>
      ))}
    </LoadingRegion>
  );
}

export function CardGridSkeleton({
  count = 6,
  columns = 3,
  label = "Loading grid",
}: {
  count?: number;
  columns?: 2 | 3 | 4;
  label?: string;
}) {
  const colClass =
    columns === 4
      ? "sm:grid-cols-2 lg:grid-cols-4"
      : columns === 2
        ? "md:grid-cols-2"
        : "sm:grid-cols-2 lg:grid-cols-3";

  return (
    <LoadingRegion
      label={label}
      className={cn("grid grid-cols-1 gap-4", colClass)}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="space-y-3 rounded-xl border border-border bg-card p-4"
        >
          <div className="flex items-center gap-3">
            <Bar className="size-11 shrink-0 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Bar className="h-4 w-2/3" />
              <Bar className="h-3 w-1/3" />
            </div>
          </div>
          <div className="space-y-2 pt-1">
            <Bar className="h-3.5 w-full" />
            <Bar className="h-3.5 w-4/5" />
          </div>
        </div>
      ))}
    </LoadingRegion>
  );
}

export function HeroDetailSkeleton({
  label = "Loading details",
}: {
  label?: string;
}) {
  return (
    <LoadingRegion label={label} className="space-y-6">
      <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
        <Bar className="size-20 shrink-0 rounded-full sm:size-24" />
        <div className="min-w-0 flex-1 space-y-2.5">
          <Bar className="h-3 w-28" />
          <Bar className="h-8 w-56 sm:w-72" />
          <div className="flex flex-wrap gap-2 pt-1">
            <Bar className="h-6 w-20 rounded-full" />
            <Bar className="h-6 w-24 rounded-full" />
            <Bar className="h-6 w-16 rounded-full" />
          </div>
        </div>
      </div>

      <MetricsSkeleton count={4} label="Loading key stats" />
      <TableSkeleton rows={8} cols={6} label="Loading roster and stats" />
    </LoadingRegion>
  );
}

export function WidgetSkeleton() {
  return (
    <LoadingRegion
      label="Loading live widget"
      className="flex h-screen flex-col gap-3 bg-background p-3"
    >
      <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2">
        <div className="flex items-center gap-2">
          <Bar className="h-5 w-20" />
          <Bar className="h-7 w-28 rounded-lg" />
        </div>
        <div className="flex items-center gap-1.5">
          <Bar className="h-8 w-20 rounded-lg" />
          <Bar className="h-8 w-20 rounded-lg" />
          <Bar className="h-8 w-8 rounded-lg" />
        </div>
      </div>
      <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2">
        {Array.from({ length: 6 }).map((_, idx) => (
          <Bar key={idx} className="h-28 rounded-xl" />
        ))}
      </div>
    </LoadingRegion>
  );
}
