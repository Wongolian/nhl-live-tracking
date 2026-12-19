import * as React from "react";
import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      data-slot="skeleton"
      className={cn(
        "motion-safe:animate-pulse max-w-full rounded-lg bg-foreground/10",
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
