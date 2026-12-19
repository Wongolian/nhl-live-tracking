# Overtime

A team-first NHL scoreboard and league browser built with Next.js, React, SWR and shadcn/ui. This is the GPT branch of nhl-live-tracking.

![Desktop scoreboard](docs/desktop.png)

[Mobile scoreboard](docs/mobile.png) · [Game Center](docs/game.png) · [Design notes](DESIGN.md) · [NHL API reference](NHLAPI.md)

## Run locally

Install the locked dependencies with `npm ci`, then run `npm run dev` and open [localhost:3000](http://localhost:3000). NHL and ESPN feeds require internet access. No Vercel database credentials are needed.

- Choose a date or open a shared URL such as `/?date=2026-12-15`.
- Use the arrows to change the featured matchup. Click the matchup for quick view or use its direct link to open Game Center.
- Star a team to prioritize it and personalize the sidebar. The compact view shows the entire slate. Share the URL to preserve the date, game, view and status filter.
- Use Ctrl+K or Command+K to search. Open Scores on any detail page to check the rest of the league. Use the sidebar or mobile menu to navigate.

[Favorite club](docs/favorite.png) · [All clubs](docs/clubs.png) · [Team hub](docs/toronto.png) · [Player profile](docs/player.png) · [News](docs/news.png)

## Game details

[Mobile Game Center](docs/game-mobile.png) · [Quick view](docs/quick-view.png) · [Mobile quick view](docs/quick-mobile.png) · [Box score](docs/box-score.png) · [Pregame comparison](docs/pregame.png)

Select a period to filter goals or switch between goals and shots in the period table. Open Game Center to explore the shot map, momentum, game story, box score, play-by-play and shift chart. Share the current section by copying its URL.

## Second screen

Open [/widget](http://localhost:3000/widget) in a browser source or on a second display. Use the arrows or swipe between pages. Tap a game to open its details. The layout measures the available space and adjusts when the display rotates or resizes.

![Grid on a 1920 × 480 display](docs/grid.png)

- [Compact grid](http://localhost:3000/widget?density=compact) fits more games. Use `filter=live`, `filter=upcoming` or `filter=final` to narrow the slate.
- [Spotlight](http://localhost:3000/widget?mode=spotlight&team=TOR) puts one game in focus. Set `team` to prioritize a club. Grid and Spotlight support `date=YYYY-MM-DD`.
- [Fantasy](http://localhost:3000/widget?mode=fantasy) follows tonight’s watchlist. Build it in [Fantasy](http://localhost:3000/fantasy) in the same browser or pair the displays in settings. Bench and injured reserve players are optional.
- Save the resulting widget URL to keep the chosen mode and density. Use settings to export local preferences before moving devices.

[Spotlight preview](docs/spotlight.png) · [Browser checks and previous performance audit](docs/AUDIT.md)

## Data and storage

The scoreboard refreshes every 15 seconds during play and every minute otherwise. Completed date-specific slates stop polling. Local preferences stay in browser storage. Widget pairing uses temporary files on the same server and can lose data when the server is replaced. For pairing, choose the same unique key on each device. Anyone with that key can read or replace the shared settings. Keep it out of public URLs and screenshots. Separate server instances do not share these files.

## Importing and restoring preferences

Private ESPN imports use session storage by default. Connect with **Remember private credentials** selected to persist them on this device. Existing saved private connections keep their previous preference. Disconnect to clear the saved configuration. The app sends private credentials through its server to ESPN when loading a league. The userscript asks you to verify the destination before sending anything.

Roster import previews matches and exclusions. Existing players stay on the watchlist when the 24-player limit is reached. You can undo a settings restore while the main settings panel remains open. A local restore can succeed even if a paired display is offline.

## Checks

Run `npm test`, `npm run lint`, `npm run typecheck` and `npm run build`. Use `npm start` to serve the production build.
