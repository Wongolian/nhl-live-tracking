import {
  ListSkeleton,
  PageHeaderSkeleton,
} from "@/components/ui/loading-skeletons";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-360 px-4 py-6 sm:px-6">
      <PageHeaderSkeleton hasActions />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ListSkeleton rows={7} label="Loading league headlines" />
        <ListSkeleton rows={7} label="Loading transactions wire" />
      </div>
    </div>
  );
}
