import { Skeleton } from "@/components/ui/skeleton";
export function GameCenterFallback() {
  return (
    <div className="wrap space-y-5" role="status">
      <span className="sr-only">Loading Game Center…</span>
      <Skeleton className="h-9 w-52 rounded-xl" />
      <Skeleton className="h-72 rounded-3xl" />
      <Skeleton className="h-12 max-w-2xl rounded-xl" />
      <div className="mc-columns">
        <Skeleton className="h-96 rounded-3xl" />
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    </div>
  );
}
