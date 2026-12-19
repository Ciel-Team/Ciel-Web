# Ciel link routing

The website implementation lives in [Ciel-Website](https://github.com/diimhaze/Ciel-Website). The copy here provides standalone routing tests for this repository. Keep the two copies in sync when changing public routes.

Shared links on `ciel.party` open the registered `ciel://open` desktop handler first. If the browser stays on the landing page, it checks the corresponding route on `web.ciel.party`. An unavailable player or failed check sends the visitor to `https://ciel.party/`. The page also offers manual desktop, browser and home links.

Browsers do not expose a reliable installed-app check. Some require a click to open the desktop app or suppress the protocol prompt. The landing provides a manual button. The web check requires the Ciel player marker in the HTML response.

Android retains its app intent. Its fallback returns to the landing page with `ciel_fallback=web` to skip another app launch.

Discord's Listen on Ciel link adds `ciel_install=1`. If the app handoff fails, the landing opens `/releases/` for installation. Keep this behavior in sync with the Ciel-Website repository.

Publish the web player with SPA routing enabled for the player paths before deploying the website worker. The website repository contains the worker and its deployment configuration.

## Artwork previews

Song, album and artist Share actions add optional `title`, `by` and public `art` parameters. Songs can also carry an `album` ID and a public `clip` already matched by the player. A `kind` hint disambiguates some browse IDs. These fields are removed before the app handoff. Private media, signed parameters and local files stay out of the link.

`worker/share-preview.js` and its test mirror the website's metadata code. The deployed website owns the Media binding and `/_ciel/canvas.gif` conversion endpoint. This standalone copy runs without that binding and serves stills. Deploy the corresponding Ciel-Website worker to enable rich previews on the public domain.

Run the local checks from the Desktop source root with `node --test integrations/ciel-website/ciel-links.test.mjs "integrations/ciel-website/worker/*.test.mjs"`.
