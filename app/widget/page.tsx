import { Suspense } from "react";
import type { Metadata } from "next";
import { IcueWidgetClient } from "@/components/widget/icue-widget-client";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "iCUE Widget",
  description:
    "Chromeless, touch-friendly NHL Live scoreboard grid for Corsair iCUE and XENEON EDGE displays.",
};

function WidgetFallback() {
  return (
    <div className="mx-auto w-full max-w-400 space-y-3 p-3 sm:p-4">
      <Skeleton className="h-14 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-36 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export default function WidgetPage() {
  return (
    <main>
      <Suspense fallback={<WidgetFallback />}>
        <IcueWidgetClient />
      </Suspense>
    </main>
  );
}
