"use client";

import Image from "next/image";
import { getTeamBarColor, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

export type TeamLogoBadgeSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

const SIZE_MAP: Record<
  TeamLogoBadgeSize,
  { container: string; px: number; text: string }
> = {
  xs: { container: "size-7", px: 28, text: "text-[0.625rem]" },
  sm: { container: "size-8", px: 32, text: "text-[0.6875rem]" },
  md: { container: "size-10", px: 40, text: "text-xs" },
  lg: { container: "size-12", px: 48, text: "text-xs" },
  xl: { container: "size-14 sm:size-16", px: 64, text: "text-sm" },
  "2xl": { container: "size-20 sm:size-24", px: 96, text: "text-base" },
};

export interface TeamLogoBadgeProps {
  abbrev?: string | null;
  logoUrl?: string | null;
  size?: TeamLogoBadgeSize;
  shape?: "circle" | "rounded";
  alt?: string;
  className?: string;
}

/**
 * Full-bleed team-tinted crest badge matching the landing page scoreboard cards.
 * Uses contrast-safe `getTeamBarColor` and scales the SVG logo to fill the frame.
 */
export function TeamLogoBadge({
  abbrev,
  logoUrl,
  size = "md",
  shape = "circle",
  alt,
  className,
}: TeamLogoBadgeProps) {
  const isDark = useIsDarkTheme();
  const accent = getTeamBarColor(abbrev, isDark);
  const src =
    getTeamLogoUrl(abbrev, isDark ? "dark" : "light") || logoUrl || "";
  const cfg = SIZE_MAP[size];

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden border p-0 transition-transform",
        shape === "circle" ? "rounded-full" : "rounded-2xl",
        !isDark && "border-border/80 bg-muted/55",
        cfg.container,
        className
      )}
      style={
        isDark
          ? {
              backgroundColor: `${accent}22`,
              borderColor: `${accent}55`,
            }
          : undefined
      }
    >
      {src ? (
        <Image
          src={src}
          alt={alt ?? abbrev ?? "NHL"}
          width={cfg.px}
          height={cfg.px}
          unoptimized
          className="size-full scale-125 object-contain drop-shadow-xs"
        />
      ) : (
        <span className={cn("font-bold text-foreground", cfg.text)}>
          {abbrev ?? "NHL"}
        </span>
      )}
    </div>
  );
}
