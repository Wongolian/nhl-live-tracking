"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { NhlScoreboardGame } from "@/lib/nhl";
import { useReducedMotion } from "@/lib/use-motion";
import { GameCard } from "./game-card";

const ROTATION_MS = 8000;

interface FeaturedGamesProps {
  games: NhlScoreboardGame[];
  favoriteTeam: string | null;
  onToggleFavorite: (abbrev: string) => void;
  onOpenGame: (game: NhlScoreboardGame) => void;
  onPreloadModal?: () => void;
  quickViewOpen: boolean;
}

export function FeaturedGames({
  games,
  favoriteTeam,
  onToggleFavorite,
  onOpenGame,
  onPreloadModal,
  quickViewOpen,
}: FeaturedGamesProps) {
  const reducedMotion = useReducedMotion();
  const [playing, setPlaying] = useState<boolean | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [slide, setSlide] = useState(() => ({
    id: games[0]?.id ?? 0,
    previous: 0,
  }));

  const index = Math.max(
    0,
    games.findIndex((game) => game.id === slide.id)
  );
  const game = games[index];
  const nextId = games.length > 0 ? games[(index + 1) % games.length].id : 0;
  const previous = games.find((item) => item.id === slide.previous);
  const autoplay = playing ?? !reducedMotion;
  const rotating =
    autoplay && !hovered && !focused && !quickViewOpen && games.length > 1;

  useEffect(() => {
    if (!rotating || !game) return;
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      timer = window.setTimeout(() => {
        setSlide({ id: nextId, previous: game.id });
      }, ROTATION_MS);
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [rotating, game, nextId]);

  if (!game) return null;

  function move(by: number) {
    const id = games[(index + by + games.length) % games.length].id;
    setSlide({ id, previous: game.id });
  }

  function renderCard(item: NhlScoreboardGame) {
    return (
      <GameCard
        feature
        game={item}
        favoriteTeam={favoriteTeam}
        onToggleFavorite={onToggleFavorite}
        onOpenGame={onOpenGame}
        onPreloadModal={onPreloadModal}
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
      {renderCard(game)}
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
          {renderCard(previous)}
        </div>
      )}
      {games.length > 1 && (
        <div className="ot-turn">
          <button
            type="button"
            aria-label="Previous featured game"
            onClick={() => move(-1)}
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <span aria-live={rotating ? "off" : "polite"} aria-atomic="true">
            <span className="sr-only">
              {game.awayTeam.abbrev} at {game.homeTeam.abbrev}, game{" "}
            </span>
            {index + 1} / {games.length}
          </span>
          <button
            type="button"
            aria-label="Next featured game"
            onClick={() => move(1)}
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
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
