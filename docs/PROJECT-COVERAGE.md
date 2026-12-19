# Overtime coverage and local evidence
[Read the ranked findings](PROJECT-AUDIT.md). Snapshot of 259 repository files before adding these reports. Includes uncommitted work. Paths point to the audited working tree. Recommendations include regression checks and decisions to retain. They are not all observed failures. The symbol list comes from static TypeScript syntax inspection. Assets are inventoried by size.
## Production build browser checks
Chrome with axe-core WCAG A and AA tags through 2.1. Counts are affected nodes per rule. A dash means no automated violation reported for that sample. The second game run below replaces the failed concurrent game tabs, which rendered the error alert instead. Redirects show their destinations.
| Requested | Rendered | Width | Automated findings |
|---|---|---:|---|
| / | / | 1440 | label-content-name-mismatch × 9 |
| / | / | 375 | label-content-name-mismatch × 6 |
| /compare | /compare | 1440 | label-content-name-mismatch × 1 |
| /compare | /compare | 375 | – |
| /edge | /edge | 1440 | label-content-name-mismatch × 1 |
| /edge | /edge | 375 | – |
| /fantasy | /fantasy | 1440 | label-content-name-mismatch × 1 |
| /fantasy | /fantasy | 375 | – |
| /game/2026020547 | /game/2026020547 | 1440 | label-content-name-mismatch × 1 |
| /game/2026020547 | /game/2026020547 | 375 | – |
| /game/2026020547/preview | /game/2026020547 | 1440 | label-content-name-mismatch × 1 |
| /game/2026020547/preview | /game/2026020547 | 375 | – |
| /leaders | /leaders | 1440 | label-content-name-mismatch × 1 |
| /leaders | /leaders | 375 | – |
| /multiview | /multiview | 1440 | label-content-name-mismatch × 1 |
| /multiview | /multiview | 375 | – |
| /news | /news | 1440 | label-content-name-mismatch × 1 |
| /news | /news | 375 | – |
| /player/8478402 | /player/8478402 | 1440 | definition-list × 1, label-content-name-mismatch × 1 |
| /player/8478402 | /player/8478402 | 375 | definition-list × 1, scrollable-region-focusable × 1 |
| /playoffs | /playoffs | 1440 | label-content-name-mismatch × 1 |
| /playoffs | /playoffs | 375 | – |
| /standings | /standings | 1440 | color-contrast × 46, label-content-name-mismatch × 1 |
| /standings | /standings | 375 | – |
| /teams | /teams | 1440 | label-content-name-mismatch × 1 |
| /teams | /teams | 375 | – |
| /teams/EDM | /teams/EDM | 1440 | button-name × 1, color-contrast × 13, label-content-name-mismatch × 1 |
| /teams/EDM | /teams/EDM | 375 | button-name × 1, color-contrast × 1 |
| /watchlist | /fantasy | 1440 | label-content-name-mismatch × 1 |
| /watchlist | /fantasy | 375 | – |
| /widget | /widget | 1920 | label-content-name-mismatch × 1 |
| /widget | /widget | 800 | label-content-name-mismatch × 1 |
| /compare?mode=teams | /compare | 1440 | label-content-name-mismatch × 1 |
| /compare?mode=teams | /compare | 375 | – |
| /player/8478402?section=analytics | /player/8478402 | 1440 | – |
| /player/8478402?section=analytics | /player/8478402 | 375 | – |
| /player/8478402?section=edge | /player/8478402 | 1440 | – |
| /player/8478402?section=edge | /player/8478402 | 375 | – |
| /player/8478402?section=history | /player/8478402 | 1440 | – |
| /player/8478402?section=history | /player/8478402 | 375 | – |
| /player/8478402?section=standard | /player/8478402 | 1440 | – |
| /player/8478402?section=standard | /player/8478402 | 375 | – |
| /teams/EDM?section=edge | /teams/EDM | 1440 | color-contrast × 1, label-content-name-mismatch × 1 |
| /teams/EDM?section=edge | /teams/EDM | 375 | color-contrast × 1 |
| /teams/EDM?section=roster | /teams/EDM | 1440 | color-contrast × 6, label-content-name-mismatch × 1 |
| /teams/EDM?section=roster | /teams/EDM | 375 | color-contrast × 6 |
| /teams/EDM?section=schedule | /teams/EDM | 1440 | color-contrast × 1, label-content-name-mismatch × 2 |
| /teams/EDM?section=schedule | /teams/EDM | 375 | color-contrast × 1, label-content-name-mismatch × 1 |
| /widget?mode=fantasy | /widget | 1920 | – |
| /widget?mode=fantasy | /widget | 800 | – |
| /widget?mode=spotlight | /widget | 1920 | – |
| /widget?mode=spotlight | /widget | 800 | – |
| /game/2026020547?section=boxscore | /game/2026020547 | 1440 | color-contrast × 13, label-content-name-mismatch × 1 |
| /game/2026020547?section=boxscore | /game/2026020547 | 375 | color-contrast × 13 |
| /game/2026020547?section=ice | /game/2026020547 | 1440 | color-contrast × 1, label-content-name-mismatch × 1, nested-interactive × 1 |
| /game/2026020547?section=ice | /game/2026020547 | 375 | color-contrast × 1, nested-interactive × 1 |
| /game/2026020547?section=pbp | /game/2026020547 | 1440 | color-contrast × 1, label-content-name-mismatch × 1 |
| /game/2026020547?section=pbp | /game/2026020547 | 375 | button-name × 20, color-contrast × 1 |
| /game/2026020547?section=shifts | /game/2026020547 | 1440 | label-content-name-mismatch × 1 |
| /game/2026020547?section=shifts | /game/2026020547 | 375 | – |
| /game/2026020547?section=story | /game/2026020547 | 1440 | label-content-name-mismatch × 1 |
| /game/2026020547?section=story | /game/2026020547 | 375 | – |

## Handler checks
One sequential local sample per request. Times include reading the response. Body sizes are decoded bytes. Cache state varied. POST requests used empty JSON. Widget pairing used an empty test key with GET only. Null fields can be legitimate for other positions.
| Request under /api | HTTP | ms | bytes | Selected response fields |
|---|---:|---:|---:|---|
| GET scores | 200 | 97 | 34069 | gameWeek 7, oddsPartners 7, games 8 |
| GET standings | 200 | 23 | 58522 | standings 32 |
| GET wire | 200 | 66 | 12326 | transactions 20, news 12 |
| GET search | 200 | 361 | 11204 | players 65, games 8 |
| GET players/search?q=McDavid | 200 | 103 | 366 | results 2 |
| GET glossary | 200 | 7 | 75829 |  |
| GET espn/matchup?away=CAR&home=COL&date=2026-12-18 | 200 | 50 | 2117 | awayInjuries 0, homeInjuries 5 |
| GET game/2026020547 | 200 | 78 | 33219 |  |
| GET game/2026020547/play-by-play | 200 | 80 | 135966 | tvBroadcasts 3, plays 332, rosterSpots 40 |
| GET game/2026020547/shifts | 200 | 92 | 274825 | data 773 |
| GET game/2026020547/story | 200 | 252 | 9585 | tvBroadcasts 3 |
| GET player/8478402/advanced?section=analytics&role=S | 200 | 934 | 17586 | skaterSeasons 12, goalieSeasons 0 |
| GET player/8478402/advanced?section=standard&role=S | 200 | 228 | 17017 | skaterSeasons 12, goalieSeasons 0 |
| GET player/8478402/compare | 200 | 493 | 8679 | goalieEdge null |
| GET player/8478402/edge-deep?position=skater | 200 | 427 | 28634 | goalieEdge null |
| GET playoffs/bracket?year=2026 | 200 | 117 | 15838 | series 15 |
| GET playoffs/series?year=2026&letter=A | 200 | 160 | 14094 | games 6 |
| GET teams/EDM/archive?season=20242025&gameType=2 | 200 | 362 | 28332 |  |
| GET teams/EDM/schedule?month=2026-12 | 200 | 203 | 25657 | games 13 |
| GET teams/EDM/compare | 200 | 385 | 6068 |  |
| GET teams/EDM/edge-deep | 200 | 127 | 3974 | speedDetail null, shotSpeedDetail null, zoneTimeDetail null, shotLocationDetail null, teamAnalytics null |
| GET watchlist/tonight?ids=8478402 | 200 | 4 | 290 | items 1 |
| GET widget/sync?key=temporary-audit-empty | 200 | 3 | 111 | watchlist 0, categories null, scoringProfile null, favoriteTeam null, updatedAt null |
| POST fantasy/espn | 400 | 4 | 49 |  |
| POST fantasy/espn/resolve-roster | 200 | 2 | 51 | resolved 0 |
| GET nhle-sprite (game 2026020547, event 85) | 200 | 9 | 221853 |  |

## Pages (16)

| File | Symbols or size | Decision or next check |
|---|---|---|
| [app/(site)/compare/page.tsx](<../app/(site)/compare/page.tsx>) | CompareFallback:13, ComparePage:32 | Keep URL pairs, give team failures the same retry as players. |
| [app/(site)/edge/page.tsx](<../app/(site)/edge/page.tsx>) | EdgeFallback:14, EdgeLoader:30, EdgePage:38 | Stream independent club and player rankings separately if one lags. |
| [app/(site)/fantasy/page.tsx](<../app/(site)/fantasy/page.tsx>) | FantasyFallback:14, FantasyPage:24 | Retain lazy ESPN tab and test direct league entry. |
| [app/(site)/game/\[gameId\]/page.tsx](<../app/(site)/game/[gameId]/page.tsx>) | GameCenterLoader:48, GameCenterRoute:77 | Keep server seed, exercise one lost primary feed. |
| [app/(site)/game/\[gameId\]/preview/page.tsx](<../app/(site)/game/[gameId]/preview/page.tsx>) | RedirectToGameCenter:4, LegacyGamePreviewRedirect:13 | Redirect passed. Preserve valid section query if old links carry one. |
| [app/(site)/leaders/page.tsx](<../app/(site)/leaders/page.tsx>) | LeadersFallback:15, LeadersLoader:32, LeadersPage:43 | Keep role-specific failures and make category shareable. |
| [app/(site)/multiview/page.tsx](<../app/(site)/multiview/page.tsx>) | MultiViewFallback:13, MultiViewPage:26 | Keep URL pins and test a live game finishing. |
| [app/(site)/news/page.tsx](<../app/(site)/news/page.tsx>) | NewsFallback:15, NewsWireServer:28, NewsPage:37 | Keep parallel reads and preserve section and filter in URL. |
| [app/(site)/page.tsx](<../app/(site)/page.tsx>) | Scores:5 | Keep matching server and SWR keys, test missing seed recovery. |
| [app/(site)/player/\[playerId\]/page.tsx](<../app/(site)/player/[playerId]/page.tsx>) | PlayerFallback:41, PlayerLoader:52, PlayerProfilePage:71 | Stream log separately from player identity. |
| [app/(site)/playoffs/page.tsx](<../app/(site)/playoffs/page.tsx>) | PlayoffsFallback:13, PlayoffsLoader:29, PlayoffsPage:40 | Share bracket year and round in links. |
| [app/(site)/standings/page.tsx](<../app/(site)/standings/page.tsx>) | StandingsFallback:16, StandingsLoader:33, StandingsPage:43 | Persist historical date and grouping in URL. |
| [app/(site)/teams/\[abbrev\]/page.tsx](<../app/(site)/teams/[abbrev]/page.tsx>) | TeamHubFallback:34, TeamHubLoader:45, TeamHubPage:88 | Defer secondary injury and archive reads from first render. |
| [app/(site)/teams/page.tsx](<../app/(site)/teams/page.tsx>) | TeamsFallback:14, TeamsLoader:30, TeamsPage:35 | Keep directory available when rankings fail. |
| [app/(site)/watchlist/page.tsx](<../app/(site)/watchlist/page.tsx>) | WatchlistRedirectPage:3 | Redirect passed. Keep roster accessible if default fantasy tab changes. |
| [app/widget/page.tsx](<../app/widget/page.tsx>) | WidgetPage:12 | Check fixed-height spotlight and fantasy alongside grid. |

## API handlers (25)

| File | Symbols or size | Decision or next check |
|---|---|---|
| [app/api/espn/matchup/route.ts](<../app/api/espn/matchup/route.ts>) | GET:16 | Differentiate no starter announced from an unavailable provider. |
| [app/api/fantasy/espn/resolve-roster/route.ts](<../app/api/fantasy/espn/resolve-roster/route.ts>) | POST:76 | Validate every candidate and expose ambiguous matches. |
| [app/api/fantasy/espn/route.ts](<../app/api/fantasy/espn/route.ts>) | POST:20 | Keep no-store and use synthetic private league fixtures. |
| [app/api/game/\[gameId\]/play-by-play/route.ts](<../app/api/game/[gameId]/play-by-play/route.ts>) | GET:11 | Keep plays separate from overview. Test final score corrections. |
| [app/api/game/\[gameId\]/route.ts](<../app/api/game/[gameId]/route.ts>) | GET:11 | Preserve a valid primary feed after a partial timeout. |
| [app/api/game/\[gameId\]/shifts/route.ts](<../app/api/game/[gameId]/shifts/route.ts>) | GET:9 | Separate empty shifts from provider errors. |
| [app/api/game/\[gameId\]/story/route.ts](<../app/api/game/[gameId]/story/route.ts>) | GET:11 | Check newly available video after final. |
| [app/api/glossary/route.ts](<../app/api/glossary/route.ts>) | GET:4 | Shorten temporary fallback cache and measure glossary duplication. |
| [app/api/nhle-sprite/route.ts](<../app/api/nhle-sprite/route.ts>) | GET:9 | Use shared timeout for replay JSON. |
| [app/api/player/\[playerId\]/advanced/route.ts](<../app/api/player/[playerId]/advanced/route.ts>) | GET:10 | Return coverage and reject unsupported section and role values. |
| [app/api/player/\[playerId\]/compare/route.ts](<../app/api/player/[playerId]/compare/route.ts>) | GET:16 | Retain retry delay and label missing advanced reports. |
| [app/api/player/\[playerId\]/edge-deep/route.ts](<../app/api/player/[playerId]/edge-deep/route.ts>) | GET:12 | Check nested detail availability before reporting success. |
| [app/api/players/search/route.ts](<../app/api/players/search/route.ts>) | GET:14 | Use as full lookup in global search. |
| [app/api/playoffs/bracket/route.ts](<../app/api/playoffs/bracket/route.ts>) | GET:9 | Test season rollover and missing bracket. |
| [app/api/playoffs/series/route.ts](<../app/api/playoffs/series/route.ts>) | GET:10 | Test series announced before games scheduled. |
| [app/api/scores/route.ts](<../app/api/scores/route.ts>) | GET:11 | Reject impossible dates. Keep finished caching tied to explicit days. |
| [app/api/search/route.ts](<../app/api/search/route.ts>) | GET:32 | Keep leaders as suggestions. Share leader limits when compatible. |
| [app/api/standings/route.ts](<../app/api/standings/route.ts>) | GET:9 | Use short lifetime for explicit current day. |
| [app/api/teams/\[abbrev\]/archive/route.ts](<../app/api/teams/[abbrev]/archive/route.ts>) | GET:10 | Reserve completed headers for complete historical results. |
| [app/api/teams/\[abbrev\]/compare/route.ts](<../app/api/teams/[abbrev]/compare/route.ts>) | GET:14 | Return partial status when standings or schedule missing. |
| [app/api/teams/\[abbrev\]/edge-deep/route.ts](<../app/api/teams/[abbrev]/edge-deep/route.ts>) | GET:12 | Indicate which of the individual feeds failed. |
| [app/api/teams/\[abbrev\]/schedule/route.ts](<../app/api/teams/[abbrev]/schedule/route.ts>) | GET:9 | Validate month bounds and distinguish failure from an off month. |
| [app/api/watchlist/tonight/route.ts](<../app/api/watchlist/tonight/route.ts>) | GET:114 | Report unresolved IDs and avoid blocking all games on one player. |
| [app/api/widget/sync/route.ts](<../app/api/widget/sync/route.ts>) | GET:167, POST:181 | Make temporary pairing explicit. Protect concurrent updates. |
| [app/api/wire/route.ts](<../app/api/wire/route.ts>) | GET:14 | Distinguish failed sections from a quiet news day. |

## Components (101)

| File | Symbols or size | Decision or next check |
|---|---|---|
| [components/compare/player-compare-cards.tsx](<../components/compare/player-compare-cards.tsx>) | PlayerPickerPopover:80, PlayerSlotCard:223, ComparisonMetricRow:379 | Test explicit picker focus on touch. |
| [components/compare/player-compare-client.tsx](<../components/compare/player-compare-client.tsx>) | TeamCompareClient:42, PlayerCompareClient:87 | Extract retry policy and split metric groups. |
| [components/compare/team-compare-client.tsx](<../components/compare/team-compare-client.tsx>) | ALL_TEAMS:37, TeamRow:49, TeamSlotCard:165, TeamCompareClient:217 | Show independent club errors and retry. |
| [components/edge/edge-hub-client.tsx](<../components/edge/edge-hub-client.tsx>) | EdgeLeaderboardCard:49, EdgeTeamLeaderboardCard:191, EdgeHubClient:284 | Keep linked tabs. Narrow transition-all. |
| [components/fantasy/espn-league-hub.tsx](<../components/fantasy/espn-league-hub.tsx>) | EspnLeagueHub:180 | Preview unresolved players and merge the roster once. |
| [components/fantasy/espn-league-tables.tsx](<../components/fantasy/espn-league-tables.tsx>) | TeamAvatar:42, EspnSeasonPointsStandings:75, EspnRosterSectionTable:398 | Test long team names and ties at narrow widths. |
| [components/fantasy/fantasy-tabs-shell.tsx](<../components/fantasy/fantasy-tabs-shell.tsx>) | EspnLeagueHub:8, FantasyTabsShell:16 | Retain lazy ESPN boundary and test hash entry. |
| [components/game/boxscore-sheet.tsx](<../components/game/boxscore-sheet.tsx>) | SkaterGroupTable:73, GoalieGroupTable:247, BoxscoreSheet:334 | Improve negative stat contrast. |
| [components/game/game-center-client.tsx](<../components/game/game-center-client.tsx>) | RinkShotMap:31, MomentumChart:35, BoxscoreSheet:38, GameStoryRecap:46, MatchupPreview:54, PlayByPlayFeed:62, ShiftChart:70, GameCenterClient:81 | Refresh live shifts and surface secondary feed errors. |
| [components/game/game-center-fallback.tsx](<../components/game/game-center-fallback.tsx>) | GameCenterFallback:3 | Keep game-specific placeholders aligned with hero height. |
| [components/game/game-detail-dialog.tsx](<../components/game/game-detail-dialog.tsx>) | BoxscoreSheet:23, MatchupPreview:26, RinkShotMap:29, GameDetailDialog:40 | Share polling logic with full Game Center. |
| [components/game/game-extras.tsx](<../components/game/game-extras.tsx>) | PeriodLinescoreCard:32, ThreeStarsCard:125 | Verify missing overtime data. |
| [components/game/game-hero-banner.tsx](<../components/game/game-hero-banner.tsx>) | GameHeroBanner:51 | Test long club names at 200% text size. |
| [components/game/game-right-rail.tsx](<../components/game/game-right-rail.tsx>) | GameStatsBarCard:152, GameRightRail:249 | Keep missing rail independent of core scores. |
| [components/game/game-story-recap.tsx](<../components/game/game-story-recap.tsx>) | GameStoryRecap:102 | Retain landing fallback and recheck late video. |
| [components/game/goal-clip-dialog.tsx](<../components/game/goal-clip-dialog.tsx>) | GoalClipDialog:63 | Verify clips have accessible text alternatives. |
| [components/game/goal-sequence-visualizer.tsx](<../components/game/goal-sequence-visualizer.tsx>) | GoalSequenceVisualizer:53 | Respect reduced motion and isolate frame updates. |
| [components/game/match-board.tsx](<../components/game/match-board.tsx>) | Club:32, MatchBoard:78 | Check postponed status parity with quick view. |
| [components/game/matchup-preview.tsx](<../components/game/matchup-preview.tsx>) | SeasonRosterTable:85, TeamGoalieBlock:213, MatchupPreview:351 | Separate unavailable ESPN data from no injuries. |
| [components/game/momentum-chart.tsx](<../components/game/momentum-chart.tsx>) | MomentumChart:90 | Provide keyboard and tap equivalents for hover annotations. |
| [components/game/nhl-rink-svg.tsx](<../components/game/nhl-rink-svg.tsx>) | NhlRinkSvg:40 | Separate static image semantics from interactive chart. |
| [components/game/penalties-summary.tsx](<../components/game/penalties-summary.tsx>) | PenaltiesSummary:36 | Distinguish missing summary from zero penalties. |
| [components/game/play-by-play-feed.tsx](<../components/game/play-by-play-feed.tsx>) | PlayByPlayFeed:71 | Name mobile replay buttons. Keep visible row limit. |
| [components/game/play-event-replay-modal.tsx](<../components/game/play-event-replay-modal.tsx>) | PlayEventReplayBody:52, PlayEventReplayModal:395 | Share replay clock and respect motion settings. |
| [components/game/rink-shot-map.tsx](<../components/game/rink-shot-map.tsx>) | RinkShotMap:66 | Offer an accessible shot list with synchronized selection. |
| [components/game/scoring-summary.tsx](<../components/game/scoring-summary.tsx>) | GoalSequenceVisualizer:24, ScoringSummary:78, Replay:224 | Keep replay metadata lazy and retain text when unavailable. |
| [components/game/shift-chart.tsx](<../components/game/shift-chart.tsx>) | ShiftChart:33 | Preserve side and period across live refreshes. |
| [components/layout/app-header.tsx](<../components/layout/app-header.tsx>) | QuickSearchDialog:45, SettingsPopover:49, GoalAlertsPopover:53, Tools:57, ScorePanel:131, AppHeader:160 | Align visible and accessible search text. |
| [components/layout/cloud-sync-hydrator.tsx](<../components/layout/cloud-sync-hydrator.tsx>) | CloudSyncHydrator:16 | Mark hydration complete only after success. |
| [components/layout/goal-alert-watcher.tsx](<../components/layout/goal-alert-watcher.tsx>) | GoalAlertWatcher:91 | Test duplicate and rescinded goals with polling. |
| [components/layout/goal-alerts-popover.tsx](<../components/layout/goal-alerts-popover.tsx>) | ALL_TEAMS:25, GoalAlertsPopover:29 | Keep in-page fallback for denied alerts. |
| [components/layout/mobile-bottom-nav.tsx](<../components/layout/mobile-bottom-nav.tsx>) | MobileBottomNav:21 | Test fixed bar clearance on focus. |
| [components/layout/nav-config.ts](<../components/layout/nav-config.ts>) | NAV_ITEMS:98 | Keep one route vocabulary across menus. |
| [components/layout/quick-search-dialog.tsx](<../components/layout/quick-search-dialog.tsx>) | ALL_TEAMS:21, QuickSearchDialog:27 | Use full player lookup beyond indexed leaders. |
| [components/layout/quick-view-event.ts](<../components/layout/quick-view-event.ts>) | 62 B | Test Back and Escape together. |
| [components/layout/score-panel.tsx](<../components/layout/score-panel.tsx>) | ScorePanel:18 | Keep shared score keys and show stale time. |
| [components/layout/settings-popover.tsx](<../components/layout/settings-popover.tsx>) | ALL_TEAMS:54, SettingsPopover:68 | Preview changes before restoring settings. |
| [components/layout/site-footer.tsx](<../components/layout/site-footer.tsx>) | SiteFooter:4 | Include footer links in route tests. |
| [components/leaders/leaders-client.tsx](<../components/leaders/leaders-client.tsx>) | LeadersClient:32 | Retain per-role retry and persist category. |
| [components/multiview/multiview-client.tsx](<../components/multiview/multiview-client.tsx>) | MultiViewGameTile:49, MultiViewClient:209 | Persist layout and scope beside pins. |
| [components/news/news-wire-client.tsx](<../components/news/news-wire-client.tsx>) | Story:29, Move:73, NewsWireClient:96 | Keep filters on return from a story. |
| [components/news/pregame-wire-panel.tsx](<../components/news/pregame-wire-panel.tsx>) | PreGameWirePanel:13 | Keep watched players independent of wire success. |
| [components/player/goalie-deep-dive-tables.tsx](<../components/player/goalie-deep-dive-tables.tsx>) | GoalieDeepDiveTables:33 | Verify save percentages with incomplete seasons. |
| [components/player/player-advanced-stats.tsx](<../components/player/player-advanced-stats.tsx>) | SkaterDeepDiveTables:94, PlayerAdvancedStats:1081 | Test totals with partial coverage and extract aggregation. |
| [components/player/player-edge-panel.tsx](<../components/player/player-edge-panel.tsx>) | PercentileBar:55, EdgeMetricCard:96, PlayerEdgePanel:146, SkaterDeepEdgeSection:612, GoalieDeepEdgeSection:768 | Differentiate unsupported from unavailable tracking. |
| [components/player/player-game-log.tsx](<../components/player/player-game-log.tsx>) | PlayerGameLog:77 | Make the mobile table keyboard scrollable. |
| [components/player/player-highlights.tsx](<../components/player/player-highlights.tsx>) | RecentForm:8, PlayerHistory:54 | Test fewer than five appearances. |
| [components/player/player-profile-client.tsx](<../components/player/player-profile-client.tsx>) | PlayerAdvancedStats:46, PlayerEdgePanel:54, PlayerGameLog:62, PlayerProfileClient:70 | Nest rank and pace within dd. |
| [components/playoffs/playoff-bracket-client.tsx](<../components/playoffs/playoff-bracket-client.tsx>) | SeriesTeamRow:129, SeriesCard:205, SeriesDetailDialog:309, PlayoffBracketClient:573 | Persist year and reset obsolete series selection. |
| [components/providers/theme-provider.tsx](<../components/providers/theme-provider.tsx>) | ThemeProvider:14 | Test both light and dark contrast. |
| [components/scoreboard/featured-games.tsx](<../components/scoreboard/featured-games.tsx>) | FeaturedGames:27 | Retain local timer, reduced motion and focus pause. |
| [components/scoreboard/game-card.tsx](<../components/scoreboard/game-card.tsx>) | GameCard:28 | Keep separate favorite and quick-view targets. |
| [components/scoreboard/scoreboard-client.tsx](<../components/scoreboard/scoreboard-client.tsx>) | QuickView:26, ScoreboardClient:34 | Keep list independent of slides. Label filtered totals. |
| [components/scoreboard/scoreboard-server.tsx](<../components/scoreboard/scoreboard-server.tsx>) | ScoreboardServer:6 | Keep fallback keys identical to browser requests. |
| [components/scoreboard/scoreboard-toolbar.tsx](<../components/scoreboard/scoreboard-toolbar.tsx>) | ScoreboardToolbar:47 | Retain visible day text in accessible names. |
| [components/standings/standings-client.tsx](<../components/standings/standings-client.tsx>) | StandingsClient:30 | Persist date and view together. |
| [components/standings/standings-table.tsx](<../components/standings/standings-table.tsx>) | StandingsTable:64 | Retain aria-sort and improve streak contrast. |
| [components/teams/injury-report-card.tsx](<../components/teams/injury-report-card.tsx>) | InjuryReportCard:41 | Keep text status alongside color. |
| [components/teams/team-analytics-panel.tsx](<../components/teams/team-analytics-panel.tsx>) | RankTile:41, AnalyticsSectionCard:94, TeamAnalyticsPanel:130 | Surface missing analytics with recovery. |
| [components/teams/team-edge-panel.tsx](<../components/teams/team-edge-panel.tsx>) | TeamEdgePanel:89 | Expose partial tracking state. |
| [components/teams/team-hub-client.tsx](<../components/teams/team-hub-client.tsx>) | TeamEdgePanel:95, TeamMonthlyCalendar:103, RosterGroupCard:143, ScheduleGameRow:245, TeamHubClient:332 | Fix archive identity and season selector. Split tab implementations. |
| [components/teams/team-monthly-calendar.tsx](<../components/teams/team-monthly-calendar.tsx>) | TeamMonthlyCalendar:88 | Test year boundaries across time zones. |
| [components/teams/teams-directory-client.tsx](<../components/teams/teams-directory-client.tsx>) | TeamsDirectoryClient:22 | Keep local filtering for small club directory. |
| [components/ui/alert.tsx](<../components/ui/alert.tsx>) | Alert:21, AlertTitle:36, AlertDescription:46 | Reserve alerts for urgent messages. |
| [components/ui/avatar.tsx](<../components/ui/avatar.tsx>) | Avatar:7, AvatarImage:23, AvatarFallback:36 | Avoid repeating adjacent names in alt. |
| [components/ui/badge.tsx](<../components/ui/badge.tsx>) | Badge:33 | Improve small tinted badge contrast. |
| [components/ui/breadcrumb.tsx](<../components/ui/breadcrumb.tsx>) | Breadcrumb:6, BreadcrumbList:19, BreadcrumbItem:34, BreadcrumbLink:46, BreadcrumbPage:71, BreadcrumbSeparator:84 | Preserve links and test untyped Back. |
| [components/ui/button.tsx](<../components/ui/button.tsx>) | Button:40 | Limit transitions to intended properties. |
| [components/ui/calendar.tsx](<../components/ui/calendar.tsx>) | CompactCalendar:41 | Distinguish absent schedule from off days. |
| [components/ui/card.tsx](<../components/ui/card.tsx>) | Card:4, CardHeader:17, CardTitle:27, CardDescription:40, CardContent:50, CardFooter:60 | Keep heading levels at call sites. |
| [components/ui/collapsible.tsx](<../components/ui/collapsible.tsx>) | CollapsibleContent:9 | No static import found. Confirm before removal. |
| [components/ui/dialog.tsx](<../components/ui/dialog.tsx>) | Dialog:8, DialogTrigger:12, DialogPortal:18, DialogClose:24, DialogOverlay:30, DialogContent:46, DialogHeader:79, DialogFooter:89, DialogTitle:102, DialogDescription:118 | Test nested dialog focus return. |
| [components/ui/dropdown-menu.tsx](<../components/ui/dropdown-menu.tsx>) | DropdownMenu:8, DropdownMenuPortal:14, DropdownMenuTrigger:22, DropdownMenuContent:33, DropdownMenuGroup:53, DropdownMenuItem:61, DropdownMenuCheckboxItem:84, DropdownMenuRadioGroup:110, DropdownMenuRadioItem:121, DropdownMenuLabel:145, DropdownMenuSeparator:165, DropdownMenuShortcut:178, DropdownMenuSub:194, DropdownMenuSubTrigger:200, DropdownMenuSubContent:224 | Check submenu keyboard use on short displays. |
| [components/ui/empty.tsx](<../components/ui/empty.tsx>) | Empty:4, EmptyHeader:17, EmptyMedia:45, EmptyTitle:60, EmptyDescription:70, EmptyContent:83 | Supply recovery actions where useful. |
| [components/ui/input.tsx](<../components/ui/input.tsx>) | Input:4 | Enforce accessible names at call sites. |
| [components/ui/loading-skeletons.tsx](<../components/ui/loading-skeletons.tsx>) | LoadingRegion:8, TableRowPlaceholder:29, TableSkeleton:51, ListSkeleton:80, ListRows:92, MetricsSkeleton:109, MatchSkeleton:125, CalendarSkeleton:143, RinkSkeleton:161, ProfileSkeleton:184 | Announce grouped loading once. |
| [components/ui/local-date-time.tsx](<../components/ui/local-date-time.tsx>) | LocalDateTime:27 | Check server and client time zone differences. |
| [components/ui/popover.tsx](<../components/ui/popover.tsx>) | Popover:7, PopoverTrigger:11, PopoverAnchor:17, PopoverContent:23 | Verify Escape returns focus. |
| [components/ui/progress.tsx](<../components/ui/progress.tsx>) | Progress:21 | No static import found. Confirm before removal. |
| [components/ui/segmented-control.tsx](<../components/ui/segmented-control.tsx>) | SegmentedControl:27 | Keep pressed state and test long labels. |
| [components/ui/select.tsx](<../components/ui/select.tsx>) | Select:8, SelectGroup:14, SelectValue:20, SelectTrigger:26, SelectScrollUpButton:48, SelectScrollDownButton:66, SelectContent:84, SelectItem:119 | Require a name at each trigger. |
| [components/ui/separator.tsx](<../components/ui/separator.tsx>) | Separator:7 | Keep decorative dividers silent. |
| [components/ui/sheet.tsx](<../components/ui/sheet.tsx>) | Sheet:8, SheetTrigger:12, SheetClose:18, SheetPortal:22, SheetOverlay:28, SheetContent:44, SheetHeader:87, SheetFooter:97, SheetTitle:110, SheetDescription:123 | No static import found. Confirm before removal. |
| [components/ui/skeleton.tsx](<../components/ui/skeleton.tsx>) | Skeleton:4 | Keep global reduced-motion overrides. |
| [components/ui/stat-comparison-bar.tsx](<../components/ui/stat-comparison-bar.tsx>) | StatComparisonBar:11 | No static import found. Reconcile with comparison bars. |
| [components/ui/stat-tooltip.tsx](<../components/ui/stat-tooltip.tsx>) | StatHeaderTooltip:14 | Make definitions focusable and touch accessible. |
| [components/ui/switch.tsx](<../components/ui/switch.tsx>) | Switch:7 | Check external labels for all switches. |
| [components/ui/table.tsx](<../components/ui/table.tsx>) | Table:4, TableHeader:22, TableBody:32, TableRow:45, TableHead:55, TableCell:68 | Label and focus overflowing regions. |
| [components/ui/tabs.tsx](<../components/ui/tabs.tsx>) | Tabs:11, LinkedTabs:20, BaseTabs:45, TabsList:58, TabsTrigger:74, TabsContent:90 | Test invalid and conditional URL tabs. |
| [components/ui/team-logo-badge.tsx](<../components/ui/team-logo-badge.tsx>) | TeamLogoBadge:35 | Check duplicate team names in alt. |
| [components/ui/toggle-group.tsx](<../components/ui/toggle-group.tsx>) | ToggleGroupContext:10, ToggleGroup:20, ToggleGroupItem:51 | Keep single and multi selection distinct. |
| [components/ui/toggle.tsx](<../components/ui/toggle.tsx>) | Toggle:30 | Name icon-only states. |
| [components/ui/tooltip.tsx](<../components/ui/tooltip.tsx>) | TooltipProvider:7, Tooltip:20, TooltipTrigger:24, TooltipContent:30 | Keep essential content available without hover. |
| [components/ui/view-transition-wrappers.tsx](<../components/ui/view-transition-wrappers.tsx>) | DirectionalTransition:8 | Keep default none for untyped updates. |
| [components/watchlist/watchlist-client.tsx](<../components/watchlist/watchlist-client.tsx>) | WatchlistClient:104 | Show capacity and failed lookups. |
| [components/watchlist/watchlist-tonight-strip.tsx](<../components/watchlist/watchlist-tonight-strip.tsx>) | WatchlistTonightStrip:20 | Retain expansion and distinguish off night from failure. |
| [components/widget/icue-widget-client.tsx](<../components/widget/icue-widget-client.tsx>) | Spotlight:50, Fantasy:54, Preferences:57, QuickView:60, Grid:66, IcueWidgetClient:221 | Include displayed date in accessible name. |
| [components/widget/spotlight-broadcast-ticker.tsx](<../components/widget/spotlight-broadcast-ticker.tsx>) | SpotlightBroadcastTicker:85 | Subscribe to changed motion preference. |
| [components/widget/widget-fantasy-view.tsx](<../components/widget/widget-fantasy-view.tsx>) | WidgetFantasyView:45 | Separate empty roster from unavailable feed. |
| [components/widget/widget-settings-dialog.tsx](<../components/widget/widget-settings-dialog.tsx>) | WidgetSettingsDialog:59 | Announce copy and backup feedback. |
| [components/widget/widget-spotlight-view.tsx](<../components/widget/widget-spotlight-view.tsx>) | WidgetSpotlightView:84 | Reuse carousel pause behavior for keyboard interaction. |

## Library and tests (63)

| File | Symbols or size | Decision or next check |
|---|---|---|
| [lib/__tests__/analytics-and-calendar.test.ts](<../lib/__tests__/analytics-and-calendar.test.ts>) | 3648 B | Add month boundary fixtures. |
| [lib/__tests__/nhl-core.test.ts](<../lib/__tests__/nhl-core.test.ts>) | 16184 B | Test contradictory game states. |
| [lib/__tests__/parallel.test.ts](<../lib/__tests__/parallel.test.ts>) | 534 B | Exercise rejected workers. |
| [lib/__tests__/slate.test.ts](<../lib/__tests__/slate.test.ts>) | 661 B | Preserve stable tiebreaks. |
| [lib/__tests__/widget-layout.test.ts](<../lib/__tests__/widget-layout.test.ts>) | 517 B | Include rotated and tiny displays. |
| [lib/__tests__/widget-sync-and-backup.test.ts](<../lib/__tests__/widget-sync-and-backup.test.ts>) | 5410 B | Add real restore and retry coverage. |
| [lib/cacheKeys.ts](<../lib/cacheKeys.ts>) | 2123 B | Validate calendar dates beyond regex. |
| [lib/calendar-utils.ts](<../lib/calendar-utils.ts>) | 3003 B | Test two games on one date. |
| [lib/espn/fantasy.test.ts](<../lib/espn/fantasy.test.ts>) | 9939 B | Exercise ambiguous roster identities. |
| [lib/espn/fantasy.ts](<../lib/espn/fantasy.ts>) | 23606 B | Validate unknown lineup and scoring codes. |
| [lib/espn/nhl.test.ts](<../lib/espn/nhl.test.ts>) | 1839 B | Include missing team aliases. |
| [lib/espn/nhl.ts](<../lib/espn/nhl.ts>) | 13444 B | Keep injury availability distinct from healthy roster. |
| [lib/expected-goals.ts](<../lib/expected-goals.ts>) | 4111 B | Label estimates and document assumptions. |
| [lib/fantasy-scoring.ts](<../lib/fantasy-scoring.ts>) | 5738 B | Check winning goals on lead reversals. |
| [lib/favorites.ts](<../lib/favorites.ts>) | 807 B | Validate imported team abbreviations. |
| [lib/fetcher.ts](<../lib/fetcher.ts>) | 237 B | Expose typed status and retry delay. |
| [lib/formatters.ts](<../lib/formatters.ts>) | 3666 B | Test percentage and clock rounding. |
| [lib/game-helpers.ts](<../lib/game-helpers.ts>) | 7324 B | Check missing regional broadcasts. |
| [lib/gameStatus.ts](<../lib/gameStatus.ts>) | 4868 B | Keep shared state classification. |
| [lib/goal-alerts.ts](<../lib/goal-alerts.ts>) | 4004 B | Test denied notification permissions. |
| [lib/goal-replay-utils.ts](<../lib/goal-replay-utils.ts>) | 1576 B | Handle missing event IDs. |
| [lib/jersey.ts](<../lib/jersey.ts>) | 280 B | Keep missing numbers distinct from zero. |
| [lib/local-storage-store.ts](<../lib/local-storage-store.ts>) | 2479 B | Filter cross-tab events by key. |
| [lib/nhl/client.ts](<../lib/nhl/client.ts>) | 1665 B | Reuse shared timeouts and add an overall deadline. |
| [lib/nhl/edge-deep.ts](<../lib/nhl/edge-deep.ts>) | 6557 B | Check nested detail fields. |
| [lib/nhl/edge-league.ts](<../lib/nhl/edge-league.ts>) | 4146 B | Keep independent leaderboard categories. |
| [lib/nhl/edge-team.ts](<../lib/nhl/edge-team.ts>) | 5365 B | Indicate partial team coverage. |
| [lib/nhl/game-story.ts](<../lib/nhl/game-story.ts>) | 2406 B | Differentiate missing from delayed recap. |
| [lib/nhl/game.ts](<../lib/nhl/game.ts>) | 2472 B | Isolate per-source timeouts and parsing. |
| [lib/nhl/glossary-data.ts](<../lib/nhl/glossary-data.ts>) | 7196 B | Measure client dictionary overlap. |
| [lib/nhl/glossary.ts](<../lib/nhl/glossary.ts>) | 870 B | Use shorter lifetime after outages. |
| [lib/nhl/index.ts](<../lib/nhl/index.ts>) | 527 B | Keep browser imports type-only where appropriate. |
| [lib/nhl/leaders.ts](<../lib/nhl/leaders.ts>) | 1019 B | Separate leader throttling when supported. |
| [lib/nhl/news.ts](<../lib/nhl/news.ts>) | 2821 B | Test syndicated duplicates. |
| [lib/nhl/play-by-play.ts](<../lib/nhl/play-by-play.ts>) | 1076 B | Allow late corrections. |
| [lib/nhl/player-advanced.ts](<../lib/nhl/player-advanced.ts>) | 16871 B | Carry report coverage through merge. |
| [lib/nhl/player-feed.test.ts](<../lib/nhl/player-feed.test.ts>) | 2758 B | Exercise mixed player and leader cooldown. |
| [lib/nhl/player-feed.ts](<../lib/nhl/player-feed.ts>) | 1971 B | Expose last-good age. |
| [lib/nhl/player-reports.test.ts](<../lib/nhl/player-reports.test.ts>) | 7959 B | Test failed fallback after optional 400. |
| [lib/nhl/player-reports.ts](<../lib/nhl/player-reports.ts>) | SORT:18 | Preserve valid summaries during optional retry. |
| [lib/nhl/player-v2.test.ts](<../lib/nhl/player-v2.test.ts>) | 5566 B | Test trades with totals and splits. |
| [lib/nhl/player-v2.ts](<../lib/nhl/player-v2.ts>) | 7842 B | Validate nested statline fields. |
| [lib/nhl/player.ts](<../lib/nhl/player.ts>) | 5708 B | Project legacy views consistently. |
| [lib/nhl/playoffs.ts](<../lib/nhl/playoffs.ts>) | 4868 B | Test April year switch. |
| [lib/nhl/scores.ts](<../lib/nhl/scores.ts>) | 1261 B | Keep completed profile limited to dated slates. |
| [lib/nhl/shifts.ts](<../lib/nhl/shifts.ts>) | 1319 B | Return distinct upstream failure. |
| [lib/nhl/standings.ts](<../lib/nhl/standings.ts>) | 907 B | Avoid completed TTL for today. |
| [lib/nhl/team-analytics.ts](<../lib/nhl/team-analytics.ts>) | 6779 B | Cache league reads by season and reuse shared season helper. |
| [lib/nhl/team.ts](<../lib/nhl/team.ts>) | 4891 B | Distinguish missing from temporarily unavailable. |
| [lib/nhl/types.ts](<../lib/nhl/types.ts>) | 20775 B | Add runtime validation at external boundaries. |
| [lib/parallel.ts](<../lib/parallel.ts>) | 619 B | Reuse mapper in roster resolver. |
| [lib/schedule-strength.ts](<../lib/schedule-strength.ts>) | 5731 B | Parameterize historical pace assumptions. |
| [lib/settings-backup.ts](<../lib/settings-backup.ts>) | 4512 B | Validate backup version before any write. |
| [lib/slate.ts](<../lib/slate.ts>) | 585 B | Keep immutable sort. |
| [lib/sprite-replay.test.ts](<../lib/sprite-replay.test.ts>) | 2885 B | Test sparse replay samples. |
| [lib/sprite-replay.ts](<../lib/sprite-replay.ts>) | 7390 B | Share interpolation and clock logic. |
| [lib/teams.ts](<../lib/teams.ts>) | 11869 B | Separate historic and current aliases. |
| [lib/units.ts](<../lib/units.ts>) | 1392 B | Test display rounding. |
| [lib/use-resolved-dark.ts](<../lib/use-resolved-dark.ts>) | 501 B | Check initial system theme. |
| [lib/utils.ts](<../lib/utils.ts>) | 175 B | Keep class merging centralized. |
| [lib/watchlist.ts](<../lib/watchlist.ts>) | 7712 B | Prevent silent eviction at capacity. |
| [lib/widget-layout.ts](<../lib/widget-layout.ts>) | 663 B | Test narrowest display layout. |
| [lib/widget-sync.ts](<../lib/widget-sync.ts>) | 3388 B | Define clear and replace semantics. |

## App shell and styles (15)

| File | Symbols or size | Decision or next check |
|---|---|---|
| [app/(site)/layout.tsx](<../app/(site)/layout.tsx>) | SiteLayout:10 | Keep skip link. Check sticky focus clearance. |
| [app/apple-icon.tsx](<../app/apple-icon.tsx>) | AppleIcon:6 | Verify icon at install size. |
| [app/error.tsx](<../app/error.tsx>) | ErrorPage:3 | Exercise retry with stale data. |
| [app/favicon.ico](<../app/favicon.ico>) | 25931 B | Check against current branding. |
| [app/global-error.tsx](<../app/global-error.tsx>) | GlobalError:2 | Test root layout failure separately. |
| [app/globals.css](<../app/globals.css>) | 11042 B | Keep reduced motion and improve status tokens. |
| [app/icon.svg](<../app/icon.svg>) | 266 B | Compare icon variants visually before removal. |
| [app/layout.tsx](<../app/layout.tsx>) | RootLayout:46 | Match theme color to active surface. |
| [app/league.css](<../app/league.css>) | 4895 B | Document ownership of shared selectors. |
| [app/manifest.ts](<../app/manifest.ts>) | 1133 B | Check manifest theme and icons against layout metadata. |
| [app/match.css](<../app/match.css>) | 23290 B | Test sticky controls with enlarged text. |
| [app/not-found.tsx](<../app/not-found.tsx>) | NotFound:2 | Keep recovery links for invalid IDs. |
| [app/overtime.css](<../app/overtime.css>) | 33802 B | Keep carousel rules scoped. |
| [app/studio.css](<../app/studio.css>) | 14312 B | Check cascade against league and overtime. |
| [app/widget/widget.css](<../app/widget/widget.css>) | 14678 B | Test fixed low heights. |

## Repository support files

| File | Bytes | Scope |
|---|---:|---|
| .gitignore | 560 | Inventory and tooling scope. No changes applied. |
| .mcp.json | 175 | Inventory and tooling scope. No changes applied. |
| .vscode/mcp.json | 116 | Inventory and tooling scope. No changes applied. |
| AGENTS.md | 1047 | Reconcile guidance with current behavior. |
| CLAUDE.md | 421 | Reconcile guidance with current behavior. |
| DESIGN.md | 2906 | Reconcile guidance with current behavior. |
| NHLAPI.md | 71741 | Reconcile guidance with current behavior. |
| README.md | 3440 | Reconcile guidance with current behavior. |
| components.json | 446 | Inventory and tooling scope. No changes applied. |
| docs/AUDIT.md | 6290 | Reconcile guidance with current behavior. |
| docs/box-score.png | 285720 | Historical reference only. Refresh after layout changes. |
| docs/clubs.png | 745567 | Historical reference only. Refresh after layout changes. |
| docs/desktop.png | 614081 | Historical reference only. Refresh after layout changes. |
| docs/favorite.png | 645927 | Historical reference only. Refresh after layout changes. |
| docs/game-mobile.png | 104089 | Historical reference only. Refresh after layout changes. |
| docs/game.png | 285694 | Historical reference only. Refresh after layout changes. |
| docs/grid.png | 394854 | Historical reference only. Refresh after layout changes. |
| docs/lineup.png | 266408 | Historical reference only. Refresh after layout changes. |
| docs/mobile.png | 167092 | Historical reference only. Refresh after layout changes. |
| docs/news.png | 756680 | Historical reference only. Refresh after layout changes. |
| docs/player.png | 417869 | Historical reference only. Refresh after layout changes. |
| docs/pregame.png | 346790 | Historical reference only. Refresh after layout changes. |
| docs/quick-mobile.png | 88853 | Historical reference only. Refresh after layout changes. |
| docs/quick-view.png | 404443 | Historical reference only. Refresh after layout changes. |
| docs/spotlight.png | 178539 | Historical reference only. Refresh after layout changes. |
| docs/toronto.png | 380262 | Historical reference only. Refresh after layout changes. |
| eslint.config.mjs | 382 | Inventory and tooling scope. No changes applied. |
| extensions/tampermonkey/README.md | 1565 | Review explicit import consent and retention with synthetic data. |
| extensions/tampermonkey/nhl-live-espn-sync.user.js | 7178 | Review explicit import consent and retention with synthetic data. |
| next.config.js | 910 | Inventory and tooling scope. No changes applied. |
| package-lock.json | 417234 | Inventory and tooling scope. No changes applied. |
| package.json | 1021 | Inventory and tooling scope. No changes applied. |
| postcss.config.js | 77 | Inventory and tooling scope. No changes applied. |
| public/faceoff.svg | 6758 | Check static and metadata references before cleanup. |
| public/next.svg | 1375 | Check static and metadata references before cleanup. |
| public/vercel.svg | 629 | Check static and metadata references before cleanup. |
| skills-lock.json | 378 | Inventory and tooling scope. No changes applied. |
| tsconfig.json | 683 | Inventory and tooling scope. No changes applied. |
| vitest.config.mts | 289 | Inventory and tooling scope. No changes applied. |
