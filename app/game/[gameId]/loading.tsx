import {
  ListSkeleton,
  MatchSkeleton,
} from "@/components/ui/loading-skeletons";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-4 py-6 sm:px-6">
      <MatchSkeleton label="Loading game center" />
      <ListSkeleton rows={6} label="Loading scoring and game events" />
    </div>
  );
}
