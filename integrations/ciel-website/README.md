# Ciel link routing

Shared links on `ciel.party` open the registered `ciel://open` desktop handler first. If the browser stays on the landing page, it checks the corresponding route on `web.ciel.party`. An unavailable player or failed check sends the visitor to `https://ciel.party/`. The page also offers manual desktop, browser and home links.

Browsers do not expose a reliable installed-app check. Some require a click to open the desktop app or suppress the protocol prompt. In those cases the manual button remains available and the timed fallback runs. A successful web check confirms an HTML response from the player, which may still be a single-page app's fallback document.

Android retains its app intent. Its fallback returns to the landing page with `ciel_fallback=web` to skip another app launch.

Copy both files in `worker/` into the corresponding website worker directory, preserving any newer website changes. Deploy that worker on `ciel.party` using the website's deployment process. Publish the updated web player first, with SPA routing enabled for the player paths. The worker has not been deployed by this build.

Run the local checks with `node --test integrations/ciel-website/ciel-links.test.mjs` from the Ciel source root.
