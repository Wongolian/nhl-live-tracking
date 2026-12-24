import {
  PageHeaderSkeleton,
  TableSkeleton,
} from "@/components/ui/loading-skeletons";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-360 px-4 py-6 sm:px-6">
      <PageHeaderSkeleton hasActions />
      <TableSkeleton rows={12} cols={8} label="Loading NHL standings" />
    </div>
  );
}
