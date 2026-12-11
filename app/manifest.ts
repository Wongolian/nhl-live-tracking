import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NHL Live — Scoreboard & Game Center",
    short_name: "NHL Live",
    description:
      "Real-time NHL scoreboard, multi-game command center, player watchlist, NHL EDGE tracking, standings, and playoff brackets.",
    start_url: "/",
    display: "standalone",
    background_color: "#090d16",
    theme_color: "#0f172a",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
    shortcuts: [
      {
        name: "Live Scores",
        short_name: "Scores",
        url: "/",
      },
      {
        name: "Multi-Game View",
        short_name: "Multi-View",
        url: "/multiview",
      },
      {
        name: "Player Watchlist",
        short_name: "Watchlist",
        url: "/watchlist",
      },
      {
        name: "Standings",
        short_name: "Standings",
        url: "/standings",
      },
    ],
  };
}
