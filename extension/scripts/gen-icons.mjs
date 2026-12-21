import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

const brand = new URL('../../app/public/brand/', import.meta.url);
const target = new URL('../public/icon/', import.meta.url);
mkdirSync(target, { recursive: true });
// shortcut: the snow, ciel and festive variants, and the default icon/*.png (snow), are PNGs from Ciel-PC, not drawn here.
const names = readdirSync(brand).filter((name) => /^waves-.*\.svg$/.test(name));
for (const name of names) {
  const id = name.slice('waves-'.length, -'.svg'.length);
  const source = readFileSync(new URL(name, brand), 'utf8');
  const variant = new URL('variants/' + id + '/', target);
  mkdirSync(variant, { recursive: true });
  for (const size of [16, 32, 48, 96, 128]) {
    const png = new Resvg(source, { fitTo: { mode: 'width', value: size } }).render().asPng();
    writeFileSync(new URL(size + '.png', variant), png);
  }
}
