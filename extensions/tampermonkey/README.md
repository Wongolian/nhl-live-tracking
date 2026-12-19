# NHL Live — ESPN Fantasy 1-Click Sync (Tampermonkey)

A lightweight userscript that adds a floating **Sync to NHL Live** pill on `https://fantasy.espn.com/hockey/*` so you don't have to manually copy `leagueId`, `seasonId`, `SWID`, or `espn_s2` from DevTools.

## Install (3 Steps)

1. Install **Tampermonkey** in Chrome, Edge, or Firefox.
   > **Note on private leagues (`espn_s2`):** ESPN marks `espn_s2` as `HttpOnly`, which standard userscripts cannot read via `document.cookie`.
   > - **Option A (Recommended for private leagues):** Install **Tampermonkey BETA** (which supports `GM_cookie`), so the script reads `espn_s2` automatically.
   > - **Option B (Works in regular Tampermonkey):** Have your commissioner enable **League Settings → Basic Settings → Make League Viewable to Public**, then `leagueId` alone is enough.
2. Open the Tampermonkey Dashboard → **Create a new script (`+`)**, paste the contents of [nhl-live-espn-sync.user.js](./nhl-live-espn-sync.user.js), and save (`Ctrl+S`).
3. Visit your league on `https://fantasy.espn.com/hockey/...` and click **Sync to NHL Live** in the bottom-right corner.
   - Click the **⚙** button next to it anytime to change the target app URL (defaults to `http://localhost:3000`).

## Security

The script passes the payload to `/fantasy#espnSync=...` using the **URL hash fragment (`#`)**. Browsers never send `#` fragments to the server in HTTP requests, and `/fantasy` immediately clears the hash from the address bar via `history.replaceState` after import. Private imports use tab-scoped session storage by default. The app sends credentials through its server to ESPN when loading league data. Confirm the destination before importing. Disconnect to clear saved settings.
