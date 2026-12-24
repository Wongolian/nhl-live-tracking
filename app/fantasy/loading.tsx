import {
  MetricsSkeleton,
  PageHeaderSkeleton,
  TableSkeleton,
} from "@/components/ui/loading-skeletons";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-4 py-6 sm:px-6">
      <PageHeaderSkeleton hasActions />
      <MetricsSkeleton count={4} label="Loading fantasy totals" />
      <TableSkeleton rows={10} cols={7} label="Loading fantasy roster" />
    </div>
  );
}
