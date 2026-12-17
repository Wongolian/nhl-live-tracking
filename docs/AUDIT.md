# Rinkside performance and interaction review

## Production browser sample

Compared the first GPT build (`33c08b3`) with the second pass on the same Windows machine using Next.js production builds and headless Edge. Each route opened in a fresh browser context at 1920 × 480. Two seconds after DOMContentLoaded, the browser summed decodedBodySize for /_next/static/ JavaScript resources and rounded to KiB. This includes prefetches completed in that window. The sample measures decoded script volume only. Network transfer size, execution time and real-user latency require separate measurements.

| View | First GPT (KiB) | Second pass (KiB) |
| --- | ---: | ---: |
| Scores | 859 | 793 |
| Grid widget | 804 | 631 |
| Spotlight widget | 840 | 649 |
| Fantasy widget | 818 | 641 |
| Game 2026020547 | 904 | 852 |
| Team TOR | 899 | 859 |
| Player 8478402 | 887 | 825 |
| Fantasy | 848 | 793 |
| Compare | 851 | 793 |
| EDGE | 833 | 784 |
| Multi-View | 835 | 771 |
| Playoffs | 834 | 771 |

Grid went from 19 to 15 script requests and Spotlight from 20 to 16. Some site pages fetched more individual chunks, including Scores at 23 to 24. Fantasy widget state changed because an unpaired browser previously read a shared roster. The second sample opened with an empty local roster. Live slates and occasional upstream rate limits also varied between runs. Treat these single samples as directional.

## Changes

- `components/widget/icue-widget-client.tsx:47` loads each additional view, preferences and quick view on demand. The site route group keeps the navigation and site ticker out of the widget.
- `components/widget/icue-widget-client.tsx:248` skips unpaired sync. Fantasy relies on its lineup feed. Independently enabled alerts can still fetch live scores.
- `components/layout/app-header.tsx:26` defers search, preferences and notification controls. The alert listener stays mounted for previews.
- `components/scoreboard/scoreboard-client.tsx:50` avoids duplicating an available server snapshot on mount. Live polling stays active.
- `app/api/watchlist/tonight/route.ts:137` limits player lookups to six at a time. Line 166 limits deduplicated game lookups to three. These limits apply per request. Large cold rosters may wait for additional batches.
- Team and player pages defer advanced tracking requests until the corresponding panel opens. This moves some waiting time to first use of the panel.

## Verification

Type generation, TypeScript, ESLint, 44 Vitest tests and the production build passed. Browser checks covered navigation dialogs, a sample goal alert, matchup quick view, section links, mobile overflow at 375px, and the watchlist flow into Fantasy. On the December 15, 2026 slate the 1920 × 480 grid showed eight games then three, or all eleven in compact mode. The widget body fit 480px in all three modes.

[Grid](grid.png) · [Spotlight](spotlight.png) · [Single-player fantasy slate](lineup.png)

Physical iCUE hardware, private ESPN leagues and cross-instance pairing were outside these browser checks. Pairing uses temporary server files. For deployment, verify device rendering, upstream limits and field performance with real traffic.
