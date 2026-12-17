# Ciel v2.0.0 Desktop Release Plan

**Goal:** Rebuild the first desktop release for Windows, Linux and macOS with version code 1.

**Architecture:** Build on GitHub Actions runners, cross-packaging Windows and macOS ARM64 where needed. Collect installers under predictable names, verify checksums, then update the existing release and tag after every platform succeeds.

**Tech stack:** Electron, electron-builder, pnpm, GitHub Actions.

## Constraints

- Preserve version 2.0.0, version code 1 and app.ciel.haze.
- Include Windows x64, Linux x64 and ARM64, and macOS Intel and Apple silicon.
- Windows requires the native WASAPI module. Other platforms use shared audio output.

## Tasks

- [x] Add release asset staging and checksum verification, with tests.
- [x] Add platform builds and a gated release publishing job.
- [x] Update architecture selection and release notes.
- [ ] Run tests and the Windows build, then push main and dispatch the release workflow.
- [ ] Verify the release tag, assets and checksums.
