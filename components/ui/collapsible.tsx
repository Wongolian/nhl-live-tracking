"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Smooth CSS grid-row collapsible container (`grid-rows-[0fr]` ↔ `grid-rows-[1fr]`).
 */
export function CollapsibleContent({
  open,
  id,
  className,
  children,
}: {
  open: boolean;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      id={id}
      aria-hidden={!open}
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none",
        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        className
      )}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}
