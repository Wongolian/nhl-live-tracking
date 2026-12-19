"use client";

import { useReducedMotion } from "@/lib/use-motion";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { NhlScoreboardGame } from "@/lib/nhl";
import { GameCard } from "./game-card";

const ROTATION_MS = 8000;
interface Props {
  games: NhlScoreboardGame[];
  initialId: number;
  favorite: string | null;
  follow: (code: string) => void;
  open: (id: number) => void;
  onNavigate: (id: number) => void;
  quickViewOpen: boolean;
}

export function FeaturedGames({
  games,
  initialId,
  favorite,
  follow,
  open,
  onNavigate,
  quickViewOpen,
}: Props) {
  const reducedMotion = useReducedMotion();
  const [playing, setPlaying] = useState<boolean | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [slide, setSlide] = useState({ id: initialId, previous: 0 });
  const index = Math.max(
    0,
    games.findIndex((game) => game.id === slide.id),
  );
  const game = games[index];
  const nextId = games[(index + 1) % games.length].id;
  const previous = games.find((item) => item.id === slide.previous);
  const autoplay = playing ?? !reducedMotion;
  const rotating =
    autoplay && !hovered && !focused && !quickViewOpen && games.length > 1;

  // Score refreshes may replace the array without changing either matchup.
  // Keep the timer local so rotation never navigates or rerenders the list.
  useEffect(() => {
    if (!rotating) return;
    function schedule() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      timer = window.setTimeout(() => {
        setSlide({ id: nextId, previous: game.id });
      }, ROTATION_MS);
    }
    let timer: number;
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [rotating, game.id, nextId]);

  function move(by: number) {
    const id = games[(index + by + games.length) % games.length].id;
    setSlide({ id, previous: game.id });
    onNavigate(id);
  }

  function card(item: NhlScoreboardGame) {
    return (
      <GameCard
        feature
        game={item}
        favorite={favorite}
        follow={follow}
        open={() => open(item.id)}
      />
    );
  }

  return (
    <section
      className="ot-carousel"
      aria-label="Featured games"
      aria-roledescription="carousel"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => setFocused(event.target.matches(":focus-visible"))}
      onBlur={() => setFocused(false)}
    >
      {card(game)}
      {!reducedMotion && previous && previous.id !== game.id && (
        <div
          key={previous.id}
          className="ot-outgoing"
          inert
          aria-hidden="true"
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) {
              setSlide({ id: game.id, previous: 0 });
            }
          }}
        >
          {card(previous)}
        </div>
      )}
      {games.length > 1 && (
        <div className="ot-turn">
          <button aria-label="Previous featured game" onClick={() => move(-1)}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <span aria-live={rotating ? "off" : "polite"} aria-atomic="true">
            <span className="sr-only">
              {game.awayTeam.abbrev} at {game.homeTeam.abbrev}, game{" "}
            </span>
            {index + 1} / {games.length}
          </span>
          <button aria-label="Next featured game" onClick={() => move(1)}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
          <button
            aria-label={
              autoplay ? "Pause featured games" : "Play featured games"
            }
            onClick={() => {
              setPlaying(!autoplay);
              setFocused(false);
            }}
          >
            {autoplay ? (
              <Pause size={15} aria-hidden="true" />
            ) : (
              <Play size={15} aria-hidden="true" />
            )}
          </button>
        </div>
      )}
    </section>
  );
}
