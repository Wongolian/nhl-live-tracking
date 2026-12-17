# Rinkside design

The scoreboard is the home screen. Use the horizontal game ticker on other pages so fans can check scores without leaving their current view. Keep the iCUE widget independent of the site header and footer.

## Typography and color

- Use Barlow Condensed for scores and display headings. Use Inter with tabular numerals for dates, game clocks, records and data tables.
- Use the dark navy masthead and lime puck mark in both themes. Reserve red for live or urgent states and add a text label wherever color carries meaning.
- Define semantic tokens in the global styles. The Rinkside overrides and layouts live in `app/rinkside.css`. Reuse the shadcn primitives in `components/ui`.

## Layout and interactions

- Center the header, score rail and content in a 1440px container.
- Keep the weekly date selector on the scoreboard. At narrow widths show the five central days with previous, next and calendar controls.
- Show one card per row on phones, two from 640px, three from 1024px and four from 1536px. A four-game day can use a single row from 1280px.
- Give quick view, favorites and the direct game link separate keyboard targets. Keep team links in the Game Center banner.
- Retain mobile bottom navigation, sticky table columns, automatic system theme detection and manual appearance settings.
- Exclude gambling and betting content from the app and news feeds.
