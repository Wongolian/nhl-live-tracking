# Rinkside

A live NHL scoreboard and league browser built with Next.js, React, SWR and shadcn/ui. This is the GPT branch of nhl-live-tracking.

![Desktop scoreboard](docs/desktop.png)

[Mobile scoreboard](docs/mobile.png) · [Game Center](docs/game.png) · [Design notes](DESIGN.md) · [NHL API reference](NHLAPI.md)

## Run locally

Install the locked dependencies with `npm ci`, then run `npm run dev` and open [localhost:3000](http://localhost:3000). NHL and ESPN feeds require internet access. No Vercel database credentials are needed.

- Choose a date or open a shared URL such as `/?date=2026-12-15`.
- Click a matchup for quick view or follow the direct link to its full preview or Game Center.
- Star a team to sort its games first. Use the compact view for a full league schedule.
- Use Ctrl+K or Command+K to search. More opens the additional league, fantasy, and comparison tools.

## Second screen

Open [/widget](http://localhost:3000/widget) in a browser source or on a second display. Use the arrows or swipe between pages. Tap a game to open its details. The layout measures the available space and adjusts when the display rotates or resizes.

![Grid on a 1920 × 480 display](docs/grid.png)

- [Compact grid](http://localhost:3000/widget?density=compact) fits more games. Use `filter=live`, `filter=upcoming` or `filter=final` to narrow the slate.
- [Spotlight](http://localhost:3000/widget?mode=spotlight&team=TOR) puts one game in focus. Set `team` to prioritize a club. Grid and Spotlight support `date=YYYY-MM-DD`.
- [Fantasy](http://localhost:3000/widget?mode=fantasy) follows tonight’s watchlist. Build it in [Fantasy](http://localhost:3000/fantasy) in the same browser or pair the displays in settings. Bench and injured reserve players are optional.
- Save the resulting widget URL to keep the chosen mode and density. Use settings to export local preferences before moving devices.

[Spotlight preview](docs/spotlight.png) · [Performance audit](docs/AUDIT.md)

## Data and storage

The scoreboard refreshes every 15 seconds during play and every minute otherwise. Completed date-specific slates stop polling. Local preferences stay in browser storage. Widget pairing uses temporary files on the same server and can lose data when the server is replaced. For pairing, choose the same unique key on each device. Anyone with that key can read or replace the shared settings. Keep it out of public URLs and screenshots. Separate server instances do not share these files.

## Checks

Run `npm test`, `npm run lint`, `npm run typecheck` and `npm run build`. Use `npm start` to serve the production build.
