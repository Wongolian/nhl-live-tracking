import {
  CardGridSkeleton,
  PageHeaderSkeleton,
} from "@/components/ui/loading-skeletons";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-360 px-4 py-6 sm:px-6">
      <PageHeaderSkeleton />
      <CardGridSkeleton
        count={12}
        columns={4}
        label="Loading NHL teams"
      />
    </div>
  );
}
