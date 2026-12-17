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

## Data and storage

The scoreboard refreshes every 15 seconds during play and every minute otherwise. Completed date-specific slates stop polling. Local preferences stay in browser storage. Widget pairing uses temporary files on the same server and can lose data when the server is replaced. It does not provide durable cross-instance sync.

## Checks

Run `npm test`, `npm run lint`, `npm run typecheck` and `npm run build`. Use `npm start` to serve the production build.
