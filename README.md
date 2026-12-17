# Ciel

Music player for desktop and web, with a companion browser extension. Maintained by haze.

## Development

Install Node.js 22 or later and pnpm 12.11.2, then run pnpm install.

- Web player: pnpm dev
- Browser extension: pnpm --filter @ciel/extension build
- Desktop: pnpm --filter @ciel/desktop dist
- Tests: pnpm test

The extension connects to localhost:5173 by default. Set CIEL_SITE_ORIGINS to the origins of your hosted player when building the extension. Set VITE_PUBLIC_SITE_URL for shareable invite links and VITE_PARTY_SERVER_URL for a Listen Together server. Set CIEL_UPDATE_REPO in the desktop runtime environment to enable release checks.

Load the Chromium build from `extension/.output/chrome-mv3` using the browser's Load unpacked option. Firefox can load `extension/.output/firefox-mv3/manifest.json` as a temporary add-on. For a hosted player, set CIEL_SITE_ORIGINS before building the extension and set VITE_EXTENSION_ID_CHROMIUM if the store assigns a different ID.

The supplied looping video is in `app/src/assets/ciel-background.mp4`. The welcome screen always uses it. The in-app setting is under Settings → Appearance → Live background. The video respects the operating system's reduced-motion preference.

Discord presence uses application ID 1582195030787887228. Configure the corresponding application assets in Discord for rich artwork.

The project is distributed under GPLv3. Files under app/src/playback/automix retain their applicable AGPL notices. See LICENSE and the notices alongside the source.
# Feed countries

In Settings → Content Preference, choose one or more feed countries or use the device's language region automatically. Home and Explore mix the selected regions. Automatic mode uses the device locale and falls back to US when the locale has no region. Some regions may return no content or be unavailable.
