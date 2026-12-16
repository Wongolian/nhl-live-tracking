"use client";

import { useState } from "react";
import { ExternalLink, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { getGoalScorerName } from "@/lib/game-helpers";
import type { NhlGoal } from "@/lib/nhl";

const BRIGHTCOVE_ACCOUNT = "6415718365001";
const BRIGHTCOVE_PLAYER = "EXtG1xJ7H_default";

type ClipSource =
  | { type: "iframe"; src: string; externalUrl: string | null }
  | { type: "video"; src: string; externalUrl: string }
  | { type: "link"; src: string; externalUrl: string };

function resolveClipSource(goal: NhlGoal): ClipSource | null {
  const brightcoveId =
    goal.highlightClip ??
    goal.brightcoveId ??
    goal.highlightClipBrightcoveId ??
    goal.videoId ??
    null;

  if (brightcoveId && /^\d+$/.test(String(brightcoveId).trim())) {
    const cleanId = String(brightcoveId).trim();
    return {
      type: "iframe",
      src: `https://players.brightcove.net/${BRIGHTCOVE_ACCOUNT}/${BRIGHTCOVE_PLAYER}/index.html?videoId=${encodeURIComponent(
        cleanId
      )}`,
      externalUrl: goal.highlightClipSharingUrl ?? null,
    };
  }

  const rawDirectUrl =
    (typeof brightcoveId === "string" ? brightcoveId : null) ??
    goal.highlightClipSharingUrl ??
    goal.pptReplayUrl ??
    null;

  if (!rawDirectUrl) return null;

  const directUrl = rawDirectUrl.startsWith("/")
    ? `https://www.nhl.com${rawDirectUrl}`
    : rawDirectUrl;

  if (directUrl.endsWith(".mp4")) {
    return { type: "video", src: directUrl, externalUrl: directUrl };
  }

  return { type: "link", src: directUrl, externalUrl: directUrl };
}

export function GoalClipDialog({
  goal,
  variant = "pill",
}: {
  goal: NhlGoal;
  variant?: "pill" | "circle";
}) {
  const [open, setOpen] = useState(false);
  const clip = resolveClipSource(goal);

  if (!clip) return null;

  if (clip.type === "link") {
    return variant === "circle" ? (
      <a
        href={clip.externalUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Watch goal highlight"
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border/80 bg-secondary text-foreground shadow-xs transition-transform hover:scale-105 hover:bg-accent dark:border-transparent dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90"
      >
        <Play className="size-4 translate-x-px fill-current" />
      </a>
    ) : (
      <a
        href={clip.externalUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
      >
        Watch highlight
        <ExternalLink className="size-3" />
      </a>
    );
  }

  const scorerLabel = getGoalScorerName(goal) ?? "Goal highlight";

  return (
    <div
      className="flex shrink-0 items-center gap-2"
      onClick={(e) => e.stopPropagation()}
    >
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          {variant === "circle" ? (
            <button
              type="button"
              aria-label={`Watch highlight for ${scorerLabel}`}
              className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border/80 bg-secondary text-foreground shadow-xs transition-transform hover:scale-105 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 dark:border-transparent dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90"
            >
              <Play className="size-4 translate-x-px fill-current" />
            </button>
          ) : (
            <Button type="button" variant="secondary" size="xs" className="gap-1">
              <Play className="size-3 fill-current" />
              Watch highlight
            </Button>
          )}
        </DialogTrigger>

        <DialogContent className="w-[calc(100%-1.5rem)] max-w-3xl gap-3 p-3.5 sm:p-5">
          <DialogHeader className="pr-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">Goal highlight</Badge>
              <DialogTitle className="truncate text-sm">
                {scorerLabel}
                {goal.timeInPeriod ? ` • ${goal.timeInPeriod}` : ""}
              </DialogTitle>
            </div>
          </DialogHeader>

          <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
            {open &&
              (clip.type === "iframe" ? (
                <iframe
                  src={clip.src}
                  title="Goal highlight clip"
                  className="size-full border-0"
                  allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video
                  src={clip.src}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  className="size-full object-contain"
                />
              ))}
          </div>

          {clip.externalUrl && (
            <div className="flex justify-end">
              <a
                href={clip.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Open on NHL.com
                <ExternalLink className="size-3" />
              </a>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
