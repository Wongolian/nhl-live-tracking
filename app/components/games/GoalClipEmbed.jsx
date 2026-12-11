"use client";

import { useState } from "react";
import { Button, Chip, CloseButton, Link, Popover } from "@heroui/react";

const BRIGHTCOVE_ACCOUNT = "6415718365001";
const BRIGHTCOVE_PLAYER = "EXtG1xJ7H_default";

function resolveClipSource(goal) {
  const brightcoveId =
    goal?.highlightClip ??
    goal?.brightcoveId ??
    goal?.highlightClipBrightcoveId ??
    goal?.videoId ??
    null;

  if (brightcoveId && /^\d+$/.test(String(brightcoveId).trim())) {
    const cleanId = String(brightcoveId).trim();
    return {
      type: "iframe",
      src: `https://players.brightcove.net/${BRIGHTCOVE_ACCOUNT}/${BRIGHTCOVE_PLAYER}/index.html?videoId=${encodeURIComponent(
        cleanId
      )}`,
      externalUrl: goal?.highlightClipSharingUrl ?? null,
    };
  }

  const directUrl =
    (typeof brightcoveId === "string" ? brightcoveId : null) ??
    goal?.highlightClipSharingUrl ??
    goal?.pptReplayUrl ??
    null;

  if (!directUrl) return null;

  if (typeof directUrl === "string" && directUrl.endsWith(".mp4")) {
    return {
      type: "video",
      src: directUrl,
      externalUrl: directUrl,
    };
  }

  return {
    type: "link",
    src: directUrl,
    externalUrl: directUrl,
  };
}

export default function GoalClipEmbed({ goal }) {
  const [isOpen, setIsOpen] = useState(false);
  const clip = resolveClipSource(goal);

  if (!clip) return null;

  if (clip.type === "link") {
    return (
      <div className="pt-1.5 flex items-center gap-2">
        <Link
          href={clip.externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-accent"
        >
          Watch highlight
          <Link.Icon />
        </Link>
      </div>
    );
  }

  const scorerLabel =
    goal?.name?.default ??
    (goal?.firstName?.default
      ? `${goal.firstName?.default ?? ""} ${goal.lastName?.default ?? ""}`.trim()
      : goal?.scorer?.default ?? "Goal highlight");

  return (
    <div
      className="pt-1.5 flex flex-wrap items-center gap-2"
      onClick={(e) => e.stopPropagation()}
    >
      <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
        <Popover.Trigger>
          <Button
            size="sm"
            variant={isOpen ? "primary" : "secondary"}
            className="h-7 px-2.5 text-xs"
          >
            {isOpen ? "Close clip" : "▶ Watch highlight"}
          </Button>
        </Popover.Trigger>

        <Popover.Content
          placement="bottom"
          offset={10}
          className="w-[min(94vw,680px)] lg:w-[min(86vw,760px)] max-h-[82dvh] overflow-y-auto border border-border"
        >
          <Popover.Dialog className="space-y-3 p-3 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Chip size="sm" variant="soft">
                  Goal highlight
                </Chip>
                <Popover.Heading className="truncate text-xs font-semibold text-foreground">
                  {scorerLabel}
                  {goal?.timeInPeriod ? ` • ${goal.timeInPeriod}` : ""}
                </Popover.Heading>
              </div>
              <CloseButton
                aria-label="Close highlight clip"
                onPress={() => setIsOpen(false)}
              />
            </div>

            <div className="mx-auto aspect-video max-h-[65vh] w-full overflow-hidden rounded-xl bg-black">
              {clip.type === "iframe" ? (
                <iframe
                  src={clip.src}
                  title="Goal highlight clip"
                  className="h-full w-full border-0"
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
                  className="h-full w-full object-contain"
                />
              )}
            </div>
          </Popover.Dialog>
        </Popover.Content>
      </Popover>

      {clip.externalUrl && (
        <Link
          href={clip.externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-muted"
        >
          NHL.com
          <Link.Icon />
        </Link>
      )}
    </div>
  );
}
