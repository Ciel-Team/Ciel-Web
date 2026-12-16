# Platform parity

Android and TV live in [Ciel](https://github.com/diimhaze/Ciel). This repository
contains the web player, browser extension and Electron desktop app.

| Feature | Web / desktop | Android / TV |
| --- | --- | --- |
| Onboarding | Name, connection, downloads, playback, app lock, content, appearance and backup import. Saved data is prefilled. | Native onboarding, with remote navigation on TV. |
| Guest library | Local likes, follows, albums and playlists. | Device library, with native storage. |
| Radio and Replay | Listening-history radio and Replay from locally recorded or imported history. | Native listening history and radio. |
| Playlist Studio | Search, edit, lock, refill and save a private playlist. | Native Studio with additional catalogue providers. |
| Audio effects | Web Audio equalizer, spatial crossfeed, 8D and reverb. Windows supports WASAPI exclusive output. | Native audio processing and TV controls. |
| Motion background | Optional in Appearance, off by default and suppressed for reduced motion. | The app-wide motion background setting is intentionally absent. |
| NetEase | Electron supports search, playback, QR sign-in, daily picks, cloud uploads and completed-play reporting. Browser access is unavailable. | Native provider and account integration. |
| Connected devices | Electron supports LAN pairing, playback control, opt-in internet relay and library/download sync. | Native pairing, remote control, relay and download sync. |
| App lock | Local PIN gate with retry delays. Browser storage can be modified by the device owner. | Device credential and biometrics, with account lock support. |
| Updates | Electron follows stable or opted-in nightly releases. The hosted web app updates on deployment. | Phone and TV use signed APKs and the selected update channel. |

Platform-specific actions appear where they can work. Initial pairing needs a reachable local network. The optional internet relay
must be enabled on both devices. Download sync fetches each copy from the
receiving device’s sources and is opt-in. Desktop indexes downloads made after
this feature is installed. Browser APIs cannot provide Windows exclusive
audio, OS biometrics or system-tray controls.
