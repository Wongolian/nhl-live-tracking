# Overtime project audit · 18 December 2026

## Implementation follow-up

The findings below describe the original snapshot. The following changes are now in the working tree.

| Area | Changes and verification |
|---|---|
| Data integrity | Historical roster failures no longer show current players. Imports reject ambiguous names, preview exclusions and retain existing entries at capacity. Missing season metrics suppress incomplete sums. Optional report retries preserve verified summaries. |
| Loading and caching | Player logs, injury details and archive controls stream separately. Team report reads share season-specific cache entries. Report queues are bounded and pagination checks a deadline before starting additional pages. The deadline does not cancel work already in flight. |
| Game Center | Primary feeds can survive independent failures. Live shifts poll and reconcile on completion. A live NHL 429 reproduced an incorrect 502 response in production mode. Returning retry timing as data across the cached boundary preserved 429 and Retry-After in a controlled production test with a 90-second delay. This observation does not establish the cause of earlier Compare or Leaders outages. |
| Navigation and access | Added full player lookup, shareable filters, keyboard shot and goal selection, replay names, table focus, better status contrast and motion preferences. Checked a non-leader search, failed archive, standings URL changes and shot selection. Verified the eight-game list stayed in order through a manual slide change. |
| Preferences | Added backup validation and confirmation, main-panel undo and sync feedback. Pairing now requires a key, and writes serialize per key within a process. New private ESPN imports default to a browser session. Existing persistent settings are preserved. |

**Verification** — 82 tests passed across 13 test files. Lint, typecheck, production build and diff checks passed. Browser checks sampled 16 page routes and 15 alternate views at two widths. The final accessibility sweep reported no violations under the selected axe rules. Five Game Center alternate views hit upstream throttling during that sweep. Those views were rechecked against synthetic game data at both widths. The synthetic game had limited roster and shift detail. The initial evidence in the coverage ledger is preserved for comparison.

**Remaining work** — Verify a real private league, long-running live updates, screen-reader use, light-theme contrast and multi-device behavior. Measure deployed timings before tuning concurrency or changing the cache architecture. Pairing remains temporary and local to a server. Durable cross-instance storage, source-age indicators for stale snapshots, a reusable browser CI suite, extensive presentation refactors and speculative bundle cleanup remain outside the implemented changes.

[Coverage by file, browser results and API measurements](PROJECT-COVERAGE.md)

**Fix misleading data first.** A missing archive can show the current roster, a fantasy import can silently replace a watched player, and an incomplete report can look like a career total. Those outcomes matter more than shaving time off a skeleton. Next, fix mobile and keyboard access, then measure the slower request paths before changing cache durations.

## 1. Data correctness and recovery

### High · Historical teams can show current players

- `components/teams/team-hub-client.tsx:394,1287` — In archive mode, a null historical roster falls back to the current roster. The season picker lives under Stats at line 622, so the Roster tab can also lose the context of the selection.
- `lib/nhl/team.ts:131,152` and `app/api/teams/[abbrev]/archive/route.ts:36–43` — Both unavailable and missing results become null. Even a double failure gets a successful response with completed-game headers. The shared definition at `lib/nhl/client.ts:13` allows an hour of shared freshness and a day of stale reuse.

Use an explicit season label in both tabs. Show the requested roster or a season-specific unavailable message. Return separate statuses for missing, partial and transient failure. Use the longest cache only for a complete historical result. Keep current-season requests on a shorter profile.

**Regression test** — Select 2024–25 with valid stats and a failed roster, then switch tabs. No current-only player should appear. Retry should restore that season without changing the selection.

### High · Roster imports can select the wrong person or silently evict someone

- `app/api/fantasy/espn/resolve-roster/route.ts:32,49–60,80–92` — Matching falls through from exact name to any result from the same team, then the first result. An ambiguous search can insert an unrelated player. Input is cast and trimmed before validation. Six-at-a-time batches wait for the slowest member of each batch.
- `components/fantasy/espn-league-hub.tsx:405–437` — The import excludes IR, truncates to 24, reads JSON without checking response status and counts resolved rows as imported. A failed JSON response with no resolved field can produce a zero-player success message.
- `lib/watchlist.ts:51,55–67` — Prepending a new player to a full list silently discards the last player. A bulk import performs one storage update per row.

Validate input, use the existing bounded mapper, accept only unique confident matches, and preview ambiguous names, existing entries, excluded players and capacity changes. Commit one deduplicated update after the user reviews any removals. Count added, updated and skipped separately. Test a full list, a traded player, duplicate names, and an upstream failure. Apply the same capacity rule to individual stars.

### High · Advanced statistics can lose valid rows or imply complete coverage

- `lib/nhl/player-reports.ts:169–217` — If a named summary is complete but an optional report returns 400, the retry branch clears the good summary. If the league lookup then fails, the known summary is lost. Other optional failures can leave blank metrics even when summary succeeds.
- `components/player/player-advanced-stats.tsx:67–80,105–129` — The nullable sum returns a total when any value exists. For example, 100 hits plus a missing year yields 100. A full-career GP denominator can then misrepresent the rate. This is a code-path finding, not a claim about McDavid’s actual totals.
- `lib/nhl/player-advanced.ts:369`, `app/api/player/[playerId]/advanced/route.ts:32–39` and `components/player/player-advanced-stats.tsx:1099` — A nonempty summary drives normal caching. The component reads data and loading but drops SWR error information.

Keep verified rows until a replacement passes completeness checks. Track expected seasons, observed seasons and failures for each metric. For incomplete metrics show a dash or a clearly labeled covered-season total with matched GP. Preserve zero as a real value. Offer retry for transient failures and reserve empty states for confirmed absence. Add fixtures for optional 400 followed by failed recovery, genuine zero, missing year, and a split-team season.

### High · A single failed game source can take down Game Center

- `lib/nhl/game.ts:38–73` — Parallel requests are appropriate. A rejected boxscore or landing rejects the whole group, although the UI can use either. A malformed optional right-rail JSON body can also reject the result. A partial final can receive completed caching.
- `app/(site)/game/[gameId]/page.tsx:57–64` and `components/game/game-center-client.tsx:167–185` — A server failure falls back to another request in the browser. During the concurrent deep-link sweep all five Game Center sections showed the error state. All five loaded on a sequential rerun. No captured upstream status establishes the cause. This does not prove a stale route or rate limit.

Parse and settle each feed independently. Preserve one usable primary source, require both authoritative misses for a 404, and give partial finals a short retry. Log source, status, elapsed time and completeness without private payloads. Test valid boxscore plus landing timeout, malformed rail, both missing, and delayed final corrections.

### Medium · Team analytics can disappear behind HTTP 200

- `lib/nhl/edge-deep.ts:125–134,203–219` returns an object even when all four detail requests resolve to null. The object passes the truthiness check in `app/api/teams/[abbrev]/edge-deep/route.ts:32–42`.
- `lib/nhl/team-analytics.ts:78–86,136–151` collapses upstream failures to empty arrays. `components/teams/team-analytics-panel.tsx:137` returns nothing for missing analytics.
- The local EDM response had a team summary but null speed, shot speed, zone time, shot location and team analytics. A partial 200 is reasonable if the response identifies its gaps.

Expose availability per section and distinguish unsupported from transient. Keep the summary on screen and provide a retry for failed sections. Confirm request paths, response types and season filters using recorded status and schema fixtures before changing upstream URLs. Apply the same status policy to player EDGE and team comparison. `components/compare/team-compare-client.tsx:232–241,345` lacks the player comparison’s independent retry UI.

### Medium · Shifts can stay stale during live play

`lib/nhl/shifts.ts:39–51` maps failed responses and exceptions to zero rows. `components/game/game-center-client.tsx:141–165` polls live plays but gives shifts no interval and disables focus refresh. A long-open shift chart may freeze while the event feed advances. Poll only while the tab is visible and live, stop at final after a reconciliation read, and preserve last-good rows on error. Test empty, late, failed and final charts.

## 2. Responsiveness, caching and React architecture

### Measure the path to useful stats

The sequential production-build sample returned 12 McDavid seasons in **934 ms for analytics** and **228 ms for standard**, followed by **493 ms for comparison**. These were single local reads in that order. The second request could reuse data. They do not establish a typical latency or a regression.

- `lib/nhl/player-advanced.ts:352–369` and `lib/nhl/player-reports.ts:24–56,132–169` — A skater analytics request needs a summary and five other reports. Four process-local slots mean at least two waves on a fully cold named lookup. A ten-second per-fetch timeout excludes queue time and repeated page searches. Measure queue wait, named lookup, fallback count and time to first useful table separately. Keep the concurrency cap pending measurements. Add an overall deadline, prioritize the visible table and allow secondary metrics to finish separately. Avoid preloading every tab or fetching all careers on hover.
- `lib/nhl/player-feed.ts:5–20,26–34,50–56` and `lib/nhl/leaders.ts:14,30` — Leader and player calls share a process-local cooldown. One 429 can suppress unrelated uncached reads in that instance. A previous snapshot younger than an hour may mask an outage and can be cached again as fresh. Preserve source timestamps, surface stale status and respect Retry-After. Scope cooldowns only if provider limits are known to be independent. Different instances can have different snapshots. This is a plausible explanation for intermittent behavior, not a diagnosis of an earlier incident.
- `lib/fetcher.ts:3–5` drops retry metadata. Reuse the typed error pattern in `components/compare/player-compare-client.tsx:51–69` so permanent misses stop retrying, 429s honor the supplied delay, and transient failures retain the last valid view. Avoid increasing global TTLs to hide upstream faults.
- `app/api/watchlist/tonight/route.ts:135–168,180` — At the 24-player limit a cold path can ask for 24 headers and 24 stats feeds before fetching unique live game details. Failed landings disappear. Preserve sorted keys and bounded work. Start live-game requests as team identities resolve, return unresolved IDs and separate slow season summaries from tonight’s matchup. Test the full limit. The measured single-player request cannot predict that case.
- `lib/nhl/team-analytics.ts:122–143` — The cached entry takes a team ID but the four league queries depend on season. Cache the validated league rows once per season, then compute individual ranks. Compare request counts across two clubs before and after.

### Shorten the first render without splitting everything

- `app/(site)/player/[playerId]/page.tsx:58`, `lib/nhl/player.ts:84–103` and `app/(site)/teams/[abbrev]/page.tsx:59–65` — Reads already start in parallel, but the slowest log, bio, injury report or season selector can hold up core content. Stream secondary sections behind their own Suspense boundaries. Preserve the existing server seed and avoid fetching the same payload on mount. Verify with one deliberately delayed fixture and compare time to the heading and first meaningful stat.
- `components/teams/team-hub-client.tsx:378`, `components/player/player-advanced-stats.tsx:105`, `components/fantasy/espn-league-hub.tsx:401` and `components/watchlist/watchlist-client.tsx:167` — Split by independent behavior. Move strict totals, season selection and roster merging into pure tested functions. Keep URL ownership in the shell and mount expensive tab bodies on demand. Line count alone does not justify a rewrite or memoization.
- `components/ui/stat-tooltip.tsx:25–35` — Every mounted header subscribes to one glossary key and imports fallback definitions. SWR can deduplicate requests. The concern is subscriber work and duplicate definitions, not one network call per header. The local glossary was 75,829 decoded bytes. Profile a dense table before moving lookup to one table-level subscription or serving only overrides.
- `components/game/goal-sequence-visualizer.tsx:232–258` and `components/game/play-event-replay-modal.tsx:89–111` — Share playback timing, cleanup and motion preferences. Isolate frame-driven updates from static rink and controls. Confirm with a React profile, checking pause, seek, speed and dialog close.

**Keep** the local carousel timer, stable All Games list, reduced-motion listener, on-demand Game Center modules, limited event rows, URL-backed tabs, explicit transition defaults and cached server seeds. Avoid introducing a new state library or replacing SWR without a measured reason. The local scan found no static imports of the sheet, collapsible, progress and stat-comparison-bar wrappers. Confirm external usage before deletion. Unused source alone does not imply delivered bundle cost.

## 3. Web design and accessibility

The following browser findings are from Chrome in the default theme. Counts depend on the loaded slate and selected view. Verify fixes at both widths, with keyboard and touch, and in both themes.

| Priority and location | Evidence and correction |
|---|---|
| High · `components/game/play-by-play-feed.tsx:466–474` | 20 unnamed replay controls at 375 px. The text becomes display-none. Keep an sr-only name including event and period, or apply an equivalent accessible label. |
| High · `components/teams/team-hub-client.tsx:622` | Unnamed season combobox at both widths. Associate a visible Season label with the trigger. |
| High · `components/game/nhl-rink-svg.tsx:58` and `components/game/rink-shot-map.tsx:406–478` | Image role contains focusable goals. Other shot types have pointer handlers without equivalent keyboard behavior. Keep the drawing decorative with a synchronized, keyboard-selectable shot list, or implement an interactive group with one roving focus target. Provide tap and focus equivalents for momentum annotations at `components/game/momentum-chart.tsx:579`. |
| Medium · `components/ui/badge.tsx:17–20`, `components/standings/standings-table.tsx:293` | 46 desktop standings contrast flags. A sampled 10 px badge measured 3.47:1. Use separate foreground tokens for tinted versus solid badges. Target at least 4.5:1 for normal text. |
| Medium · `components/teams/team-hub-client.tsx:586`, `components/game/boxscore-sheet.tsx:200` | Mobile IR text measured 3.41:1. A negative box score value measured 4.4:1. Adjust the foreground on each actual surface. Keep signed values and status text. |
| Medium · `components/player/player-profile-client.tsx:353–365` | Pace or rank small text is a sibling of dd inside a definition group. Nest supporting text in dd and verify the label and value read together. |
| Medium · `components/ui/table.tsx:6–10` | Mobile player log has a scrollable region without a focus target. Give overflowing containers a contextual name, focus ring and keyboard access. Avoid redundant tab stops for tables that fit. |
| Medium · `components/layout/app-header.tsx:79`, `components/scoreboard/scoreboard-toolbar.tsx:89`, `components/widget/icue-widget-client.tsx:341` | Search, dates and widget today controls expose names differing from visible text. Retain visible wording including Today and move the longer date or shortcut into a description. |
| Medium · `components/ui/stat-tooltip.tsx:45–56` | A plain span is not a keyboard trigger. Offer a focusable definitions control or accessible glossary for dense tables. Avoid nesting a new button inside a sortable header button. |
| Medium · `components/game/goal-sequence-visualizer.tsx:64`, `components/game/play-event-replay-modal.tsx:67` | Both clocks start playing. CSS motion overrides cannot stop JavaScript animation. Start paused when reduced motion is requested and reuse the carousel’s subscription for widget rotation. |

### Navigation and discoverability

- `app/api/search/route.ts:34–38` and `components/layout/quick-search-dialog.tsx:40` — Search offers players but indexes leaders. The local index held 65 players. Retain instant suggestions and query the existing player search after a short debounce when the user types. Merge by ID, label partial results and test a non-leader.
- `components/standings/standings-client.tsx:32–35`, `components/news/news-wire-client.tsx:103–105`, `components/playoffs/playoff-bracket-client.tsx:581,618` — Date, grouping, section or round can disappear on reload. Use validated URL values with sensible defaults. Keep transient hover, dialog and motion states local.
- `components/scoreboard/scoreboard-client.tsx:164–181` — The carousel now leaves the list intact. Under Live or Final the heading still reads All Games while counting only matches. Use the active filter name when narrowed. Preserve the separate sidebar watchlist.

## 4. Storage, pairing and maintenance

- `app/api/widget/sync/route.ts:29–35,147–164,194–223` — The current file store is per server and temporary, as documented. Missing or invalid keys converge on one default. Two read-modify-write operations can lose independent changes despite atomic rename. For local use, require an explicit valid pair and show the temporary lifetime. If durable multi-instance pairing is a product goal, use shared storage with version-checked writes. Test simultaneous roster and scoring edits. No production storage was changed.
- `components/layout/cloud-sync-hydrator.tsx:21–37` and `lib/widget-sync.ts:61–98` — A key is marked hydrated before success. Cancellation or network failure can suppress retry for that mount. Empty remote fields are skipped. Mark completion after successful application, define merge versus replace, and verify that clearing a list cannot inadvertently resurrect it.
- `lib/settings-backup.ts:84–148` — Import accepts an object without checking version, updates stores incrementally and reports success even for an empty object. Parse and validate the whole versioned payload, preview replacements, retain an undo snapshot and report remote publication separately.
- `extensions/tampermonkey/README.md:17`, `components/fantasy/espn-league-hub.tsx:134` and `app/api/fantasy/espn/route.ts:77` — Preserve explicit opt-in, fragment clearing and no-store. Show the destination and retention period before pairing, offer session-only persistence and verify disconnect with synthetic credentials. No private account was used.
- `vitest.config.mts:10–12` — Default discovery is confined to library tests. Add a handler suite with recorded, sanitized fixtures for success, empty, partial, 404, 429, timeout and malformed responses. Add browser checks for the selected season, mobile replay names, chart navigation, carousel stability, and keyboard table access. Keep deterministic fixtures in CI and put live provider checks in a separate optional smoke run.

## 5. Delivery order and evidence limits

1. **Correctness** — Implement archive isolation, explicit roster resolution and capacity, and complete metric accounting. Require regression fixtures before merging.
2. **Recovery** — Preserve successful feeds, expose missing sections, retain retry metadata and refresh live shifts. Record status and timing per source. Verify Compare, Leaders, Game Center and EDGE during controlled outages.
3. **Accessibility** — Fix names, table focus, shot selection and contrast. Repeat the [browser matrix](PROJECT-COVERAGE.md) plus manual keyboard and screen-reader checks.
4. **Performance** — Measure cold and warm journeys separately, including queue time, first usable section, transferred bytes and request count. Change one boundary at a time. Revisit storage infrastructure only if durable pairing is required.

**Method** — Repository-wide inventory and source-pattern checks, targeted control-flow review, local Next production build, Chrome and axe-core. Applied Vercel React Best Practices, Composition Patterns, React View Transitions and the bundled Web Interface Guidelines. The Vercel Optimize skill requires a linked project and CLI. Neither was available, so this report makes no claims about deployed performance, traffic, billing or cache hit rates.

**Scope** — 259 tracked and non-ignored untracked files, including 16 pages, 25 handlers, 101 component-directory files and 63 library and test files. The ledger covers every path. Review depth varies. Support assets were inventoried, not individually visually approved. Excludes secrets, installed dependencies, build products and ignored local data. The checks sampled specific IDs and states. They do not establish all possible inputs, authenticated fantasy behavior, real multi-device writes, continuous live-game operation or full accessibility conformance. No app behavior was changed.
