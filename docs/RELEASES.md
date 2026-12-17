# Release channels

Pushes to `main` run CI and request approval for a desktop and web nightly.
The `release-approval` environment requires the repository owner's review.
Approve the pending run in GitHub Actions to build and publish Windows, macOS,
Linux and web artifacts. Leave it unapproved or reject it to prevent publication.
The workflow also verifies the owner's approval for that run before proceeding.
It removes older releases only when their nightly tag and Ciel release metadata
match. Stable releases and unrelated prereleases are preserved.

For an explicitly authorized desktop stable release, create a GitHub release
with a numeric version tag such as `v2.0.1` on the intended commit. Manually
dispatch the Desktop workflow on that commit with `release_tag` set to the
existing stable tag and approve its `release-approval` request. A blank tag builds only. The workflow checks the tag's
commit and channel before stamping metadata and attaching installers. Configure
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
