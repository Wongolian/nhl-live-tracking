import {
  CardGridSkeleton,
  MatchSkeleton,
} from "@/components/ui/loading-skeletons";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-4 py-6 sm:px-6">
      <MatchSkeleton label="Loading matchup preview" />
      <CardGridSkeleton
        count={4}
        columns={2}
        label="Loading team comparison"
      />
    </div>
  );
}
