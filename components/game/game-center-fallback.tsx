import { Skeleton } from "@/components/ui/skeleton";
import { MatchSkeleton, ListSkeleton } from "@/components/ui/loading-skeletons";
export function GameCenterFallback() {
  return (
    <div className="wrap space-y-5" role="status">
      <span className="sr-only">Loading Game Center…</span>
      <Skeleton className="h-9 w-52 rounded-xl" />
      <MatchSkeleton />
      <Skeleton className="h-12 max-w-2xl rounded-xl" />
      <div className="mc-columns">
        <ListSkeleton />
        <ListSkeleton />
      </div>
    </div>
  );
}
