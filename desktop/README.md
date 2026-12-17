# Ciel Desktop

The Electron app serves the bundled Ciel web player and implements the extension bridge locally.

Run `pnpm --filter @ciel/desktop dist` from the workspace root to build the Windows installer. Native exclusive audio requires the Windows SDK and MSVC toolchain.

The native build also needs Node API headers and the x64 `node.lib` import library. Set
`CIEL_NODE_INCLUDE_DIR` to the directory containing `node_api.h` and
`CIEL_NODE_LIB_DIR` to the directory containing `node.lib` when they are outside the
standard Node build caches. Run `node desktop/scripts/build-native.mjs --force` to
compile the module separately.

WASAPI Exclusive is available under Settings → Playback on Windows. It supports local
files and streams that Media Foundation can decode directly. SABR-only streams and
unsupported device formats use shared output. Audio Lab effects and app volume are
bypassed while exclusive output is active.
# Exclusive audio process

Windows WASAPI runs in a separate Electron utility process. Native calls are serialized there. If the process exits or times out, Ciel switches to shared output and disables exclusive audio for the current session. Restart Ciel to try exclusive output again.
