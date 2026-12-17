# Overtime

## Identity

Give each game its own palette. Use `lib/jersey.ts` to supply the official primary and secondary colors from the club directory. Gradients darken toward scores and type. Paired sleeve stripes use the secondary color. Always include a team name or abbreviation alongside the crest. Mark favorites with a filled star and an accessible pressed state.

Use Space Grotesk for titles and scores, Manrope for controls and reading, and tabular numbers for fast comparisons. The default appearance is charcoal with lavender controls. Light and system appearance remain available in settings. Red labels identify live games.

## Navigation and scores

The desktop rail groups League, Analytics and Personal destinations. On small screens use the menu for all pages and the bottom dock for frequent destinations. Keep the search shortcut and skip link available. Open the scores panel on demand from detail pages.

Game day features a single matchup over the remaining schedule, with a separate headlines column on wide screens. Compact mode puts every matchup in the schedule. Make the game surface, club stars, arrows and direct game link separate keyboard targets. Preserve the date, filter, featured game and density in the URL.

## League pages

The club directory groups jersey tiles by division. Team and player profiles pair a crest or portrait with a team-colored header, a row of key numbers and a section index. Keep section navigation vertical on large displays and above the data on narrow screens. Game Center pairs a period table with a scoring timeline and team comparison gauges. Counts use each team’s share of the combined total. Percentages use a fixed 100% scale. The outer arc represents the visiting club and the inner arc represents the home club. Leave long tables horizontally scrollable inside their own panels.

## Game details

The quick-view dialog keeps the score and the Game Center link visible beside a separately scrolling event feed. On phones, stack the score above the feed. The full page offers shareable sections through the `section` query parameter. Load the tracking replay only when a goal is expanded. Share matchup and event styles through `app/match.css` so the widget uses the same controls.

## Second screen

At ultrawide aspect ratios, keep widget controls in a dedicated left column. At smaller sizes place them across the top. Color both team rows independently. Use the actual panel bounds when calculating page capacity. Always provide buttons alongside swipe navigation. Test an uneven slate, a single active fantasy player and both densities at 1920 × 480.

## Files

Shared controls use shadcn primitives in `components/ui`. The site imports league, detail and Overtime styles in that order in `app/(site)/layout.tsx`. The independent display uses `app/widget/widget.css`. Keep gambling and betting content out of views and feeds.
