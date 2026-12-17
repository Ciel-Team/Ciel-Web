# Ciel parity and connection

Use Android's naming and onboarding behavior as the reference. Keep useful features
functional on each platform and hide actions without a native equivalent.

## Acceptance

- Desktop and web offer the optional motion background in Appearance, off by default.
- Sources include Ciel Multi Source enabled and Ciel Internet Archive disabled.
  Browser sources require CORS and cannot use desktop-only authentication.
- Artist signatures default to https://signature.ciel.party and Listen Together
  defaults to https://listen.ciel.party.
- Paired phones and TVs advertise a local listener. Desktop discovers it, authenticates
  with the pairing key and exchanges encrypted requests over a persistent WebSocket.
  The existing local transport remains available for older devices. File transfers
  remain local and require the receiving device's sharing toggle and consent.
- Desktop accepts Ciel links on cold start and while running. Supported routes are
  watch, playlist, browse, channel and invite.
- Verify unit tests, builds and a local installer. Test real phone and TV handoff
  on the same network before treating hardware connectivity as verified.
- Preserve concurrent changes. Publish source only to the requested repositories,
  keep a text snapshot, and require explicit owner approval for any release.

## Website handoff

In the Ciel-Website worker's existing handoff page, retain its Android app sequence
and asset-links configuration. On desktop browsers, for supported paths, attempt
`ciel://` followed by the path without its leading slash and the original query.
After approximately 1.5 seconds, fall back to the home page. Cancel the fallback
when the page is hidden or unloaded. Keep the mobile fallback for unsupported
platforms. Test supported paths, query preservation and unsupported paths.

The website must be reviewed against its current deployed source before applying
the change. No website deployment is part of this repository's build.
