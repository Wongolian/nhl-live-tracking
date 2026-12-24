import {
  CardGridSkeleton,
  PageHeaderSkeleton,
} from "@/components/ui/loading-skeletons";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-360 px-4 py-6 sm:px-6">
      <PageHeaderSkeleton hasActions />
      <CardGridSkeleton
        count={8}
        columns={2}
        label="Loading playoff bracket"
      />
    </div>
  );
}
