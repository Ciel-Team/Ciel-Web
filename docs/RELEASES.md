# Release channels

Every push to `main` builds a desktop nightly for Windows, macOS and Linux. The
nightly workflow publishes a GitHub prerelease after all platform builds finish.
It also includes a static web build with browser extension downloads.
It removes older releases only when their nightly tag and Ciel release metadata
match. Stable releases and unrelated prereleases are preserved.

To publish a desktop stable release, create a GitHub release with a numeric
version tag such as `v2.0.1` on the intended commit. The Desktop workflow stamps
its metadata, builds installers and attaches them to the release. Configure
`VITE_PARTY_SERVER_URL` and `CIEL_ADDON_AUTH_URL` repository secrets or variables
as appropriate. The party URL defaults to `https://listen.ciel.party`; authenticated
addons need the addon auth URL. Installers currently lack platform publisher
certificates.

The updater defaults to stable. Turn on Nightly updates in Desktop Settings
to follow prereleases. Nightly installations enable that preference initially
and retain it after installing a stable release. Release codes order updates
across channels when a promotion has a lower displayed version.

For example, from stable 2.0.0, successive runs can produce nightly 2.0.1 and
2.0.2. Promoting to stable 2.0.1 makes the next nightly 2.0.2. Failed builds do not advance the displayed version. Tags include the workflow
run number to remain unique.

The web archive can be deployed to a static host. Configure the host to serve
`index.html` for application routes. A hosted stable or nightly site follows
the branch or release selected by its hosting deployment.
