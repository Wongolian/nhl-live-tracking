# Overtime review

Reviewed against the bundled Web Interface Guidelines and Vercel React best practices. Production browser checks used headless Edge on Windows. The 375px and 1440px route sweep covered Game day, the directory, team and player details, standings, Game Center, fantasy, watchlist, EDGE, leaders, compare, news, Multi-View and playoffs. No document-width overflow was observed. The widget was also checked at 1920 × 480.

## Game detail checks

- `components/game/game-detail-dialog.tsx:100` — The named shadcn dialog keeps its close control and score panel accessible while the event feed scrolls. Tested Escape from the widget and navigation from a matchup into Game Center.
- `components/game/game-center-client.tsx:142` — Opening the overview no longer requests play-by-play. Shot map, play-by-play and shifts request it on demand.
- `components/game/scoring-summary.tsx:234` — Opening a replay requests player metadata and loads the tracking component. The production check for game 2026020547 reached the replay controls.
- `components/game/game-center-client.tsx:234` — The six section choices wrap into two rows on phones so an active deep link stays visible.

## Findings and changes

- `components/scoreboard/game-card.tsx:70` — The quick-view layer intercepted favorite clicks. The crest and score layers now pass through pointer events while the stars retain their own targets.
- `components/layout/app-header.tsx:89` — Scores opened on demand replace the continuously mounted ticker. Opening the panel loads the score feed. Goal notifications and live game views can still poll independently.
- `components/layout/app-header.tsx:184` — Current-page markers, grouped navigation, keyboard search and a club shortcut share one navigation model.
- `components/scoreboard/scoreboard-toolbar.tsx:133` — The status filter, selected game and compact view survive a shared URL. Favorite club selection remains local.
- `app/widget/widget.css:749` — Ultrawide displays reserve a column for controls. The December 15 slate fit eight games and then three, or eleven at compact density.

These checks do not cover physical iCUE hardware or private ESPN league access.

## Overtime production sample

Using the browser method below, the nine measured site routes loaded 31–70 KiB less decoded JavaScript per route than the previous build. Widget modes added 1–2 KiB each and all measured 480px tall. Team, player, fantasy, EDGE and playoff pages made no browser requests to local API routes during the sample. Their initial responses can still involve server fetches.

| Route | Earlier GPT (KiB) | Overtime (KiB) |
| --- | ---: | ---: |
| Game day | 793 | 762 |
| Game Center | 852 | 790 |
| Toronto | 859 | 801 |
| McDavid | 825 | 766 |
| Fantasy | 793 | 730 |
| Compare | 793 | 729 |
| EDGE | 784 | 714 |
| Multi-View | 771 | 703 |
| Playoffs | 771 | 702 |
| Widget grid | 631 | 633 |
| Spotlight | 649 | 650 |
| Empty fantasy widget | 641 | 643 |

# Historical Rinkside audit

The following numbers apply to the two earlier GPT builds through commit `58c955b`. Overtime uses a different page structure and typefaces.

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
