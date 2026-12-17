# Ciel Implementation Plan

**Goal**  Deliver the supplied desktop player, web player and browser extension as Ciel by haze.

**Architecture**  Retain Electron, React, WXT and the shared bridge. Use the supplied wave icons and looping MP4. Store the welcome and background preferences locally.

## Constraints

- Application ID app.ciel.haze.
- Black-on-white wave icon by default.
- Discord application ID 1582195030787887228.
- Welcome uses the supplied video. The app background defaults on and can be disabled.
- Sidebar and search use translucent, blurred surfaces.
- Preserve required third-party license notices.

## Tasks

- [x] Rename packages, application identifiers, bridge namespaces and visible branding.
- [x] Replace obsolete icon assets and rotate the development extension key.
- [x] Add first-run welcome and a persistent background preference.
- [x] Integrate the supplied video into onboarding, the app and the full-screen player.
- [x] Add translucent sidebar, search field and suggestions.
- [x] Configure the Discord application ID and remove old project service defaults.
- [x] Build the Windows app and Chromium and Firefox extensions.
- [x] Verify types, tests, package contents and packaged video playback.

## Audit

The local review covered branding, application identifiers, asset replacement, bridge configuration, local storage, video streaming and installer behavior. A packaged-video issue was fixed by unpacking the MP4 and serving byte ranges. The previous installer migration hook was removed to avoid uninstalling other applications.

Ponytail Ultra was unavailable in this environment. The audit was performed locally. The Windows build is unsigned, and native WASAPI exclusive audio was omitted because the Windows compiler and SDK were unavailable.

## Account, audio and links

- [x] Move sign-in and Settings into the sidebar account menu.
- [x] Add only 8D audio, reverb and a five-band equalizer to Audio Lab.
- [x] Route effects through the shared playback bus and persist preferences.
- [x] Verify the effects with rendered Web Audio signals.
- [x] Add Ciel sharing URLs, desktop protocol handoff and a website worker integration.
- [x] Add an artist signature lookup test and retry failed API requests.

The configured signature API returned results for Taylor Swift, The Weeknd and Ariana Grande, and empty signature lists for Beyoncé and Billie Eilish. Empty results depend on the API catalogue. The website worker and updated web player require deployment for the new public landing pages to go live. The integration is in `integrations/ciel-website`.

### Audio Lab controls

- [x] Match Ciel's Spatial modes and their amount, cutoff, feed and speaker angle controls.
- [x] Add separate 8D speed and depth controls.
- [x] Add room presets and mix, size, damping, wet, dry, width, pre-delay and low-cut controls.
- [x] Route each control through Web Audio and preserve existing Audio Lab preferences.
- [x] Verify the effects with offline rendered stereo signals in Electron.

### Windows exclusive output

- [x] Build and package the native WASAPI module.
- [x] Expose output selection and exclusive mode in Playback settings.
- [x] Attempt native output for local files, compatible direct streams and addons.
- [x] Verify device enumeration and a silent exclusive session on a nondefault Windows endpoint.
- [x] Fall back to shared playback for unsupported streams or devices.

## Explore

- [x] Replace New with Explore and retain a redirect from the old route.
- [x] Match the Android Explore screen at Ciel commit 15310becf02914849d87f6b69a1f7fe937d31991.
- [x] Show six editorial release cards, remaining release shelves and the horizontal moods row when releases are available.
- [x] Use the responsive, two-to-six-column mood card grid when releases are unavailable.
- [x] Prefetch releases and categories, and test the card layout calculations.
- [x] Match shelf card spacing across Explore and support mouse dragging and touch swiping.
