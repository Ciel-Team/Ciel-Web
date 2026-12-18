# Listen Together and Library Replay Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement these tasks. Track steps with checkboxes.

**Goal:** Default Listen Together to listen.ciel.party and add Android-inspired Replay cards with listening statistics and playable story audio.

**Architecture:** Keep the existing party protocol and custom server support. Record local listening sessions in IndexedDB, aggregate them by period, and render cards and a story viewer from those records. Use an isolated audio preview engine for story clips.

**Tech Stack:** React, TypeScript, Zustand, IndexedDB, existing YouTube playback engine, Vitest.

**Reference:** [Ciel Android](https://github.com/diimhaze/Ciel), especially ListeningRecorder, ReplayModel, ReplayScreen and ReplayYearAudio.

## Global Constraints

- Use https://listen.ciel.party by default, while retaining custom servers.
- Keep invite links compatible with Android.
- Use actual local listening activity and available artwork.
- Avoid interrupting a live party for story audio.

## Review Focus

- Missing history produces a useful empty state.
- Pauses and seeks do not inflate listening time.
- Period boundaries and repeated plays are counted correctly.
- Audio stops and prior playback is restored when a story closes.
- Party links and custom servers continue to work.

## Tasks

### 1. Party defaults
- [x] Test default and custom server selection and Android invite compatibility.
- [x] Set the default server and expose its link in Listen Together.
- [x] Run party tests and typecheck.

### 2. Listening statistics
- [x] Test session accounting and period aggregation.
- [x] Persist listening sessions locally and connect the recorder to the player lifecycle.
- [x] Run replay tests.

### 3. Library and stories
- [x] Add Library cards and a Replay page with period selection and ranked lists.
- [x] Add navigable stories with artwork, progress and optional song audio.
- [x] Verify playback cleanup, accessibility and empty states.

### 4. Verification
- [x] Run workspace tests, typecheck and production build.
- [x] Review changes and merge the verified pull request.
