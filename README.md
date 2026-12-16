# Ciel Desktop and Web

Ciel's standalone web player, browser extension and Electron desktop app for Windows, macOS and Linux. Android and Android TV live in [Ciel](https://github.com/diimhaze/Ciel).

## Repository

| Directory | Purpose |
| --- | --- |
| `app/` | React and Vite web player, also used by Electron |
| `desktop/` | Electron main process, preload, native Windows audio and packaging |
| `extension/` | Chromium and Firefox extension |
| `shared/` | TypeScript contracts shared by the packages |
| `contracts/` and `fixtures/` | Versioned test inputs |
| `site-worker/` | Cloudflare Worker for the site |
| `docs/` | Architecture, compatibility and release notes |

## Development

Use Node 22 or newer and the pnpm version in `package.json`.

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build:site
```

For the Electron app, run `corepack pnpm --filter @ciel/desktop dev` with the Vite server running. To package on the current operating system, set `VITE_PARTY_SERVER_URL` to the party service and run `corepack pnpm --filter @ciel/desktop dist`. Windows exclusive audio requires the Visual Studio C++ toolchain and Windows SDK.

Set `CIEL_ADDON_AUTH_URL` at build time for addons that require Ciel authentication. The site can use `VITE_PARTY_SERVER_URL` for Listen Together. See [desktop development](desktop/README.md), [release channels](docs/RELEASES.md) and the [parity plan and Codex prompt](docs/CODEX_PARITY.md).

## Updates

Stable is the default update channel. Enable nightly updates in Desktop Settings to follow main-branch builds. A nightly installation follows nightly updates by default and retains that preference after a stable promotion. Nightlies are GitHub prereleases and only the newest marked nightly is retained.

The optional motion background is off by default. Use Appearance to turn it on or off.
