# Platform parity plan

Android and Android TV are maintained in [Ciel](https://github.com/diimhaze/Ciel).
Web, the browser extension and Electron desktop are maintained here. Check both
repositories before changing a shared feature.

## Implementation and verification

1. Compare working behavior across the four platforms. Record useful gaps and
   use native controls where an exact platform equivalent does not exist.
2. Keep Android onboarding logic consistent across phone, TV, web and desktop.
   Prefill saved values and preserve existing data unless the user imports.
3. Implement real playback, library, account and connected-device actions.
   Keep platform-only actions hidden where they cannot work.
4. Keep the app-wide motion background on web and desktop only. Default it off,
   expose it in Appearance and respect reduced-motion preferences.
5. Run pnpm typecheck, pnpm test, pnpm build:site and the desktop build
   here. In Ciel run the shared, phone and TV Gradle tests and go test ./...
   in server.
6. Review [release channels](RELEASES.md). Push only the intended source changes,
   preserve concurrent commits, and verify the resulting Actions runs. Require
   explicit owner authorization for each release or nightly publication. Delete
   only older marked nightlies after authorized publication. Android signing
   requires the existing production keystore secrets in Ciel.

## Prompt for a Codex agent

> Review the current main branches of diimhaze/Ciel and
> diimhaze/Ciel-Desktop. Use the parity plan and the repositories' current
> layouts. Compare Android, Android TV, web and desktop behavior, then implement
> useful missing features with working data paths and platform-appropriate
> controls. Keep TV remote-friendly. Match Android onboarding logic, preserve
> saved data and make the motion background an Appearance setting on web and
> desktop only, off by default. Add tests for behavior and stable/nightly
> transitions. Verify builds and release workflows. Keep web and desktop in
> Ciel-Desktop and Android/TV in Ciel. Fetch before pushing, preserve concurrent
> changes, and report any remaining platform limitations or signing requirements.
