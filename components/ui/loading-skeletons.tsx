import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "./skeleton";

type LoadingProps = { label?: string; className?: string };

// Announce a group once, and animate only the wrapper, even for dense tables.
function LoadingRegion({
  label,
  className,
  children,
}: LoadingProps & { children: ReactNode }) {
  return (
    <div
      role={label ? "status" : undefined}
      className={cn("min-w-0", className)}
    >
      {label && <span className="sr-only">{label}…</span>}
      <div
        aria-hidden="true"
        className="motion-safe:animate-pulse [&_[data-slot=skeleton]]:animate-none"
      >
        {children}
      </div>
    </div>
  );
}

function TableRowPlaceholder({ heading = false }: { heading?: boolean }) {
  return (
    <div
      className={cn(
        "grid grid-cols-[4rem_repeat(auto-fit,minmax(2rem,1fr))] grid-rows-[100%] auto-rows-[0] gap-y-6 items-center gap-x-5 overflow-hidden border-b px-5 last:border-0",
        heading ? "h-10 bg-foreground/5" : "h-11",
      )}
    >
      <Skeleton className="h-3 w-16 shrink-0" />
      {Array.from({ length: 15 }, (_, i) => (
        <Skeleton
          key={i}
          className={cn(
            "h-2.5 justify-self-center",
            i % 3 === 0 ? "w-3/4" : "w-full",
          )}
        />
      ))}
    </div>
  );
}

export function TableSkeleton({
  label,
  rows = 6,
  grouped = false,
  className,
}: LoadingProps & { rows?: number; grouped?: boolean }) {
  return (
    <LoadingRegion label={label} className={className}>
      <div className="overflow-hidden rounded-[20px] bg-card">
        <div className="space-y-2 px-5 py-4">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-3 w-3/5 max-w-md" />
        </div>
        {grouped && (
          <div className="flex h-10 items-center justify-around border-y bg-foreground/5">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-2.5 w-[12%]" />
            ))}
          </div>
        )}
        <TableRowPlaceholder heading />
        {Array.from({ length: rows }, (_, i) => (
          <TableRowPlaceholder key={i} />
        ))}
      </div>
    </LoadingRegion>
  );
}

export function ListSkeleton({
  label,
  rows = 5,
  className,
}: LoadingProps & { rows?: number }) {
  return (
    <LoadingRegion label={label} className={className}>
      <ListRows rows={rows} />
    </LoadingRegion>
  );
}

function ListRows({ rows }: { rows: number }) {
  return (
    <div className="divide-y rounded-2xl bg-card px-4">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-3.5">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className={i % 2 ? "h-3 w-1/2" : "h-3 w-2/3"} />
            <Skeleton className="h-2.5 w-1/3" />
          </div>
          <Skeleton className="h-4 w-8" />
        </div>
      ))}
    </div>
  );
}

export function MetricsSkeleton({ label, className }: LoadingProps) {
  return (
    <LoadingRegion label={label} className={className}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="space-y-4 rounded-2xl bg-card p-5">
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-7 w-1/2" />
            <Skeleton className="h-2 w-full" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

export function MatchSkeleton({ label, className }: LoadingProps) {
  return (
    <LoadingRegion label={label} className={className}>
      <div className="space-y-5 rounded-2xl bg-card p-5">
        <Skeleton className="h-3 w-1/3" />
        {[1, 2].map((i) => (
          <div key={i} className="flex items-center gap-4">
            <Skeleton className="size-12 rounded-full" />
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="ml-auto size-7" />
          </div>
        ))}
        <Skeleton className="h-3 w-1/2" />
      </div>
    </LoadingRegion>
  );
}

export function CalendarSkeleton() {
  return (
    <LoadingRegion label="Loading schedule">
      <div className="hidden grid-cols-7 gap-px bg-border md:grid">
        {Array.from({ length: 35 }, (_, i) => (
          <div key={i} className="space-y-4 bg-card p-3">
            <Skeleton className="h-3 w-5" />
            <Skeleton className="mx-auto size-9 rounded-full" />
          </div>
        ))}
      </div>
      <div className="md:hidden">
        <ListRows rows={5} />
      </div>
    </LoadingRegion>
  );
}

export function RinkSkeleton() {
  return (
    <LoadingRegion label="Loading rink data">
      <div className="rounded-2xl bg-card p-4">
        <div className="mx-auto flex aspect-[2.35] max-h-80 items-center justify-evenly rounded-[16%/35%] border-2 border-foreground/10 bg-foreground/5">
          <div className="flex h-full flex-col justify-evenly">
            <Skeleton className="aspect-square h-[30%] rounded-full" />
            <Skeleton className="aspect-square h-[30%] rounded-full" />
          </div>
          <div className="grid h-full w-1/3 place-items-center border-x-2 border-foreground/10">
            <Skeleton className="aspect-square h-[30%] rounded-full" />
          </div>
          <div className="flex h-full flex-col justify-evenly">
            <Skeleton className="aspect-square h-[30%] rounded-full" />
            <Skeleton className="aspect-square h-[30%] rounded-full" />
          </div>
        </div>
        <Skeleton className="mt-4 h-2 w-full" />
      </div>
    </LoadingRegion>
  );
}

export function ProfileSkeleton() {
  return (
    <LoadingRegion>
      <div className="flex items-center gap-6 rounded-3xl bg-card p-5 sm:gap-10 sm:p-10">
        <Skeleton className="size-20 shrink-0 rounded-full sm:size-40" />
        <div className="min-w-0 flex-1 space-y-4">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-9 w-96 sm:h-14" />
          <Skeleton className="h-3 w-4/5 max-w-lg" />
          <Skeleton className="h-3 w-1/2" />
        </div>
        <Skeleton className="hidden size-28 rounded-full lg:block" />
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="space-y-3 rounded-2xl bg-card p-4">
            <Skeleton className="h-2.5 w-12" />
            <Skeleton className="h-7 w-14" />
            <Skeleton className="h-2 w-16" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
