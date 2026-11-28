"use client";

import { useState } from "react";
import { Button, Chip, Popover } from "@heroui/react";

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
        <a
          href={clip.externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
        >
          Watch Highlight ↗
        </a>
      </div>
    );
  }

  const scorerLabel =
    goal?.name?.default ??
    (goal?.firstName?.default
      ? `${goal.firstName?.default ?? ""} ${goal.lastName?.default ?? ""}`.trim()
      : goal?.scorer?.default ?? "Goal Highlight");

  return (
    <div
      className="pt-1.5 flex flex-wrap items-center gap-2"
      onClick={(e) => e.stopPropagation()}
    >
      <Popover
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        placement="left-start"
        offset={12}
        collisionPadding={24}
        shouldCloseOnInteractOutside={(el) => {
          return !el.closest("[data-highlight-popover='true']");
        }}
      >
        <Popover.Trigger>
          <Button
            size="sm"
            variant={isOpen ? "solid" : "flat"}
            color={isOpen ? "primary" : "default"}
            className="h-6 px-2.5 text-[11px] font-semibold"
          >
            {isOpen ? "Close Clip" : "▶ Watch Highlight"}
          </Button>
        </Popover.Trigger>

        <Popover.Content
          data-highlight-popover="true"
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto z-[60] w-[min(92vw,680px)] lg:w-[min(86vw,760px)] max-h-[82vh] overflow-y-auto rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-neutral-950 p-2.5 sm:p-3 shadow-2xl"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 min-w-0">
                <Chip size="sm" variant="soft">
                  Goal Highlight
                </Chip>
                <span className="truncate text-xs font-semibold text-neutral-200">
                  {scorerLabel}
                  {goal?.timeInPeriod ? ` • ${goal.timeInPeriod}` : ""}
                </span>
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="h-6 px-2 text-[11px] text-neutral-300 shrink-0"
                onPress={() => setIsOpen(false)}
              >
                Close
              </Button>
            </div>

            <div className="aspect-video max-h-[65vh] mx-auto w-full overflow-hidden rounded-lg bg-black">
              {clip.type === "iframe" ? (
                <iframe
                  src={clip.src}
                  title="Goal Highlight Clip"
                  className="h-full w-full border-0 pointer-events-auto"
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
                  className="h-full w-full object-contain pointer-events-auto"
                />
              )}
            </div>
          </div>
        </Popover.Content>
      </Popover>

      {clip.externalUrl && (
        <a
          href={clip.externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 hover:underline"
        >
          NHL.com ↗
        </a>
      )}
    </div>
  );
}