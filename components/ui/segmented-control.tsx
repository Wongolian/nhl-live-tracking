"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SegmentedControlOption<T extends string> {
  value: T;
  label: ReactNode;
  count?: number;
  disabled?: boolean;
  ariaLabel?: string;
}

export interface SegmentedControlProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  options: readonly SegmentedControlOption<T>[];
  ariaLabel: string;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Accessible Segmented Control (`role="group"` + `aria-pressed`) with a
 * smoothly sliding active indicator pill.
 */
export function SegmentedControl<T extends string>({
  value,
  onValueChange,
  options,
  ariaLabel,
  size = "sm",
  className,
}: SegmentedControlProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef(new Map<T, HTMLButtonElement>());
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
  } | null>(null);

  useLayoutEffect(() => {
    const updateIndicator = () => {
      const container = containerRef.current;
      const activeBtn = buttonRefs.current.get(value);
      if (!container || !activeBtn) {
        setIndicator(null);
        return;
      }
      setIndicator({
        left: activeBtn.offsetLeft,
        width: activeBtn.offsetWidth,
      });
    };

    updateIndicator();

    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateIndicator);
    ro.observe(container);
    return () => ro.disconnect();
  }, [value, options, size]);

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-flex items-center rounded-lg border border-border bg-muted/60 p-0.5",
        className
      )}
    >
      {indicator && (
        <span
          aria-hidden="true"
          style={{
            width: `${indicator.width}px`,
            transform: `translateX(${indicator.left - 2}px)`,
          }}
          className="pointer-events-none absolute inset-y-0.5 left-0.5 rounded-md bg-card shadow-2xs transition-[transform,width] duration-200 ease-out motion-reduce:transition-none"
        />
      )}

      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              if (el) {
                buttonRefs.current.set(opt.value, el);
              } else {
                buttonRefs.current.delete(opt.value);
              }
            }}
            type="button"
            disabled={opt.disabled}
            aria-pressed={active}
            aria-label={opt.ariaLabel}
            onClick={() => onValueChange(opt.value)}
            className={cn(
              "relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
              size === "md"
                ? "min-h-10 px-3 text-sm"
                : "h-7 px-2.5 text-xs",
              active
                ? cn(
                    "font-semibold text-foreground",
                    !indicator && "bg-card shadow-2xs"
                  )
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {opt.label}
            {typeof opt.count === "number" && (
              <span
                className={cn(
                  "rounded px-1 py-0.2 text-[0.625rem] tabular-nums",
                  active
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground/80"
                )}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
