import {
  CardGridSkeleton,
  MetricsSkeleton,
  PageHeaderSkeleton,
} from "@/components/ui/loading-skeletons";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-4 py-6 sm:px-6">
      <PageHeaderSkeleton hasActions />
      <MetricsSkeleton count={4} label="Loading NHL EDGE summary" />
      <CardGridSkeleton
        count={6}
        columns={3}
        label="Loading EDGE leaderboards"
      />
    </div>
  );
}
