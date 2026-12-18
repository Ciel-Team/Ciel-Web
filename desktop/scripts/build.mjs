// Bundles the desktop app's main process and preload (src/) into out/, with
// the extension's lib code they share. With --with-app it first builds the
// site (app) and copies it to renderer/, which is what the app serves.
//
//   node scripts/build.mjs              main + preload only
//   node scripts/build.mjs --with-app   the site too (needs VITE_PARTY_SERVER_URL, as app's build does)

import { cpSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { buildNativeAudio } from './build-native.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const appDir = fileURLToPath(new URL('../../app/', import.meta.url));
const desktopPackage = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
if (!Number.isSafeInteger(desktopPackage.versionCode) || desktopPackage.versionCode < 1) throw new Error('Invalid desktop versionCode');
const extensionPackage = JSON.parse(readFileSync(new URL('../../extension/package.json', import.meta.url), 'utf8'));

// Build-time settings for the main process, from app's env files (.env,
// .env.local) and the environment, the environment winning (CI sets secrets there).
const vitePath = createRequire(`${appDir}package.json`).resolve('vite');
const { loadEnv } = await import(pathToFileURL(vitePath).href);
const appEnv = { ...loadEnv('production', appDir, 'CIEL_'), ...process.env };
const pairAuthUrl = (appEnv.CIEL_PAIR_AUTH_URL ?? '').trim() || 'https://addon-auth.ciel.party';

if (process.argv.includes('--with-app')) {
  // app's own Vite, with its own config (and its check for the party server).
  const vite = await import(pathToFileURL(vitePath).href);
  await vite.build({ root: appDir, configFile: `${appDir}vite.config.ts`, mode: 'production' });

  const renderer = `${root}renderer`;
  rmSync(renderer, { recursive: true, force: true });
  cpSync(`${appDir}dist`, renderer, { recursive: true });
  // The extension's zips are for browsers; the desktop app is its own bridge.
  rmSync(`${renderer}/downloads`, { recursive: true, force: true });
  console.log('renderer/ ← app/dist');
}

const common = {
  bundle: true,
  sourcemap: true,
  external: ['electron'],
  logLevel: 'info',
  define: {
    __BRIDGE_VERSION__: JSON.stringify(extensionPackage.version),
    __CIEL_BUILD_CODE__: JSON.stringify(desktopPackage.versionCode),
    // The extension's lib code, as its Chromium build compiles it.
    'import.meta.env.FIREFOX': 'false',
    __DISCORD_PRESENCE__: 'true',
    __PAIR_AUTH_URL__: JSON.stringify(pairAuthUrl),
  },
};

await build({
  ...common,
  entryPoints: [`${root}src/main.ts`],
  outfile: `${root}out/main.cjs`,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
});

await build({
  ...common,
  entryPoints: [`${root}src/preload.ts`],
  outfile: `${root}out/preload.cjs`,
  // A sandboxed preload: browser APIs plus `require('electron')`.
  platform: 'browser',
  target: 'chrome130',
  format: 'cjs',
});

await build({
  ...common,
  entryPoints: [`${root}src/trayPreload.ts`],
  outfile: `${root}out/trayPreload.cjs`,
  platform: 'browser',
  target: 'chrome130',
  format: 'cjs',
});

await build({
  ...common,
  entryPoints: [`${root}src/miniPlayerPreload.ts`],
  outfile: `${root}out/miniPlayerPreload.cjs`,
  platform: 'browser',
  target: 'chrome130',
  format: 'cjs',
});

await build({
  ...common,
  entryPoints: [`${root}src/taskbarWidgetPreload.ts`],
  outfile: `${root}out/taskbarWidgetPreload.cjs`,
  platform: 'browser',
  target: 'chrome130',
  format: 'cjs',
});
await build({
  ...common,
  entryPoints: [`${root}src/taskbarWidgetRenderer.ts`],
  outfile: `${root}out/taskbarWidgetRenderer.js`,
  platform: 'browser',
  target: 'chrome130',
  format: 'iife',
});
cpSync(`${root}src/taskbarWidget.html`, `${root}out/taskbarWidget.html`);
cpSync(`${appDir}public/brand/waves-white-transparent.svg`, `${root}out/taskbarBrand.svg`);

await build({
  ...common,
  entryPoints: [`${root}src/wasapiHost.ts`],
  outfile: `${root}out/wasapiHost.cjs`,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
});

cpSync(`${root}src/tray.html`, `${root}out/tray.html`);

buildNativeAudio();

if (!existsSync(`${root}renderer/index.html`)) {
  console.warn('\nrenderer/ is empty: run with --with-app to build the site into it, or use `pnpm dev` against the Vite server.');
}
