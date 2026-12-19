# Ciel link routing

The website implementation lives in [Ciel-Website](https://github.com/diimhaze/Ciel-Website). The copy here provides standalone routing tests for this repository. Keep the two copies in sync when changing public routes.

Shared links on `ciel.party` open the registered `ciel://open` desktop handler first. If the browser stays on the landing page, it checks the corresponding route on `web.ciel.party`. An unavailable player or failed check sends the visitor to `https://ciel.party/`. The page also offers manual desktop, browser and home links.

Browsers do not expose a reliable installed-app check. Some require a click to open the desktop app or suppress the protocol prompt. The landing provides a manual button. The web check requires the Ciel player marker in the HTML response.

Android retains its app intent. Its fallback returns to the landing page with `ciel_fallback=web` to skip another app launch.

Discord's Listen on Ciel link adds `ciel_install=1`. If the app handoff fails, the landing opens `/releases/` for installation. Keep this behavior in sync with the Ciel-Website repository.

Publish the web player with SPA routing enabled for the player paths before deploying the website worker. The website repository contains the worker and its deployment configuration.

Run the local checks with `node --test integrations/ciel-website/worker/discord-links.test.mjs` from the Ciel Desktop source root.
