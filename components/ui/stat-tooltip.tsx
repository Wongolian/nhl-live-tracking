"use client";

import useSWR from "swr";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { GLOSSARY_KEY } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { BUILTIN_GLOSSARY, type GlossaryEntry } from "@/lib/nhl/glossary-data";
import { cn } from "@/lib/utils";

export function StatHeaderTooltip({
  abbr,
  label,
  fallbackDefinition,
  className,
}: {
  abbr: string;
  label?: string;
  fallbackDefinition?: string;
  className?: string;
}) {
  const { data: glossary } = useSWR<Record<string, GlossaryEntry>>(
    GLOSSARY_KEY,
    jsonFetcher,
    {
      revalidateOnFocus: false,
      revalidateIfStale: false,
      dedupingInterval: 3600_000,
    }
  );

  const entry = glossary?.[abbr] ?? BUILTIN_GLOSSARY[abbr];
  const displayLabel = label ?? abbr;
  const title = entry?.label ?? displayLabel;
  const definition = entry?.definition ?? fallbackDefinition;

  if (!definition) {
    return <span className={className}>{displayLabel}</span>;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          aria-label={title + ". " + definition}
          className={cn(
            "inline-flex rounded focus-visible:ring-2 focus-visible:ring-ring cursor-help items-center decoration-dotted underline-offset-4 hover:underline",
            className
          )}
        >
          {displayLabel}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-64 space-y-0.5 px-3 py-2 text-left leading-snug">
        <div className="font-bold">{title}</div>
        <div className="font-normal opacity-90">{definition}</div>
      </TooltipContent>
    </Tooltip>
  );
}
