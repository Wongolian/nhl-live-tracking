import {
  CardGridSkeleton,
  MetricsSkeleton,
  PageHeaderSkeleton,
} from "@/components/ui/loading-skeletons";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-4 py-6 sm:px-6">
      <PageHeaderSkeleton hasActions />
      <CardGridSkeleton
        count={2}
        columns={2}
        label="Loading comparison profiles"
      />
      <MetricsSkeleton count={4} label="Loading stat comparison" />
    </div>
  );
}
