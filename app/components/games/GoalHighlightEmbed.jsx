"use client";

import { Link } from "@heroui/react";

const BRIGHTCOVE_BASE_URL =
  "https://players.brightcove.net/6415718365001/EXtG1xJ7H_default/index.html?videoId=";

export default function GoalHighlightEmbed({
  highlightClip,
  scorerName,
  isOpen,
}) {
  if (!highlightClip) {
    return (
      <div className="text-[11px] text-neutral-400">
        Highlight video unavailable.
      </div>
    );
  }

  const highlightUrl = `${BRIGHTCOVE_BASE_URL}${highlightClip}`;

  return (
    <>
      {isOpen ? (
        <div className="w-full">
          <iframe
            key={highlightUrl}
            src={highlightUrl}
            title={`${scorerName ?? "Player"} goal highlight`}
            allow="encrypted-media"
            allowFullScreen
            className="aspect-video w-full rounded-md"
          />
        </div>
      ) : null}
      <div className="flex justify-end">
        <Link
          href={highlightUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs"
        >
          Open Highlight in New Tab
        </Link>
      </div>
    </>
  );
}