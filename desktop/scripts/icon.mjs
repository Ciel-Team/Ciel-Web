import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

const brand = new URL('../../app/public/brand/', import.meta.url);
const build = new URL('../build/', import.meta.url);
const icons = new URL('icons/', build);
mkdirSync(icons, { recursive: true });
// shortcut: snow, ciel and festive (and build/icon.png, the snow one) are PNGs copied from Ciel-PC, not drawn here.
const names = readdirSync(brand).filter((name) => /^waves-.*\.svg$/.test(name));
for (const name of names) {
  const id = name.slice('waves-'.length, -'.svg'.length);
  const source = readFileSync(new URL(name, brand), 'utf8');
  const render = (size) => new Resvg(source, { fitTo: { mode: 'width', value: size } }).render().asPng();
  writeFileSync(new URL(id + '.png', icons), render(256));
  for (const [scale, suffix] of [[1, ''], [2, '@2x'], [3, '@3x']]) {
    writeFileSync(new URL('tray-' + id + suffix + '.png', build), render(16 * scale));
  }
}
