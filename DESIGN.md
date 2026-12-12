# NHL Live — Design System (shadcn/ui + Tailwind CSS v4)

## Overview
- **UI Primitives:** Owned shadcn/ui components in `components/ui/` backed by `radix-ui`, `lucide-react`, and `class-variance-authority`.
- **Styling & Theme:** Custom OKLCH semantic tokens in `app/globals.css` supporting automatic system preference (`next-themes`) with manual Light/Dark toggling.
- **Typography:** `Inter` with strict `tabular-nums` on every score, game clock, shot count, and stat table column.

## Responsive Layout Contract
- **Container Max Width:** `max-w-360` (`1440px`) across header, live ticker bar, scoreboard, and Game Center so large/ultrawide monitors stay balanced and readable.
- **Scoreboard Grid:** `1` column on mobile, `2` on `sm`, `3` on `lg`, `4` on `2xl`.
- **Live Ticker Bar:** Persistent NHL-style horizontal score ticker directly under the sticky header, with left/right scroll buttons, vertical date pill, and compact calendar date picker.
- **Mobile Ergonomics:** Bottom `Sheet` team picker, tabbed Game Quick-View and Game Center views, sticky player/goalie first columns in horizontally scrollable stat tables.
