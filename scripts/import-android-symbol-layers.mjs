// Export the same semibold outlines and animation groups used by Ciel Android.
// Usage: node scripts/import-android-symbol-layers.mjs <Jetpack_SF_Symbols checkout>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';

const root = process.argv[2];
if (!root) throw new Error('Pass the Jetpack_SF_Symbols checkout path.');
const data = join(root, 'sfsymbols/src/commonMain/kotlin/composables/sfsymbols/core/data');
const read = (file) => readFileSync(join(data, file), 'utf8');
const strings = (s) => [...s.matchAll(/"(?:\\.|[^"\\])*"/g)]
  .map(([v]) => JSON.parse(v.replace(/\\\$/g, '$')));
const catalog = read('SfCatalogData.kt').split('internal val SF_SYMBOL_CHUNKS:')[1].split('\n)')[0];
const entries = new Map();
for (const line of strings(catalog).flatMap((chunk) => chunk.split('\n'))) {
  const [name, location] = line.split('|');
  if (!location) continue;
  // Android resolves names by removing dots and ignoring case.
  const legacy = name.replaceAll('.', '').toLowerCase();
  entries.set(legacy, location.split(':').map(Number));
}
const starts = read('SfBlobIndex.kt').match(/SF_BLOCK_START = intArrayOf\(([^)]+)\)/)[1].split(',').map(Number);
const blocks = new Map();
function block(index) {
  if (blocks.has(index)) return blocks.get(index);
  let encoded = '';
  for (let p = starts[index]; p < starts[index + 1]; p++) {
    const file = Math.floor(p / 24);
    if (!blocks.has('pieces' + file)) blocks.set('pieces' + file, strings(read('SfBlobs' + file + '.kt')));
    encoded += blocks.get('pieces' + file)[p % 24];
  }
  const bytes = inflateRawSync(Buffer.from(encoded, 'base64'));
  blocks.set(index, bytes);
  return bytes;
}
class Reader {
  constructor(bytes, pos) { this.bytes = bytes; this.pos = pos; }
  u8() { if (this.pos >= this.bytes.length) throw new Error('Unexpected end of glyph'); return this.bytes[this.pos++]; }
  vi() {
    let value = 0, shift = 0, byte;
    do { byte = this.u8(); value |= (byte & 127) << shift; shift += 7; } while (byte & 128);
    return value >>> 0;
  }
  zz() { const v = this.vi(); return (v >>> 1) ^ -(v & 1); }
}
function node(r) {
  const flags = r.u8(), mode = r.u8(), color = r.u8();
  r.u8();
  const ties = r.vi();
  for (let i = 0; i < ties * 2; i++) r.zz();
  const contours = Array.from({ length: r.vi() }, () => r.vi());
  const tags = r.vi();
  for (let i = 0; i < tags; i++) r.vi();
  const children = Array.from({ length: r.vi() }, () => node(r));
  return { together: !!(flags & 32), erase: !!(mode & 1), color, contours, children };
}
function glyph(r) {
  const ops = Array.from({ length: r.vi() }, () => r.u8());
  const count = ops.reduce((sum, op) => sum + (op === 2 ? 3 : op < 2 ? 1 : 0), 0);
  const regular = [], high = [];
  let x = 0, y = 0;
  for (let i = 0; i < count; i++) { x += r.zz(); y += r.zz(); regular.push(x, y); }
  for (let i = 0; i < count * 2; i++) r.zz(); // light master
  for (let i = 0; i < count * 2; i++) high.push(regular[i] + r.zz());
  const points = regular.map((v, i) => (v + (high[i] - v) * ((590.8 - 400) / 600)) * (i % 2 ? -1 : 1));
  r.u8(); const wiggle = r.u8(); if (wiggle === 9) r.vi(); r.u8();
  const anchors = r.vi(); for (let i = 0; i < anchors * 2; i++) r.zz();
  const roots = Array.from({ length: r.vi() }, () => node(r));
  const contours = [];
  let cursor = 0, path = '';
  const fmt = (v) => String(Math.round(v * 100) / 100);
  for (const op of ops) {
    const n = op === 2 ? 6 : op < 2 ? 2 : 0;
    path += ['M', 'L', 'C', 'Z'][op] + points.slice(cursor, cursor + n).map(fmt).join(' ');
    cursor += n;
    if (op === 3) { contours.push(path); path = ''; }
  }
  let group = 0;
  const layers = [];
  function walk(n, g) {
    if (!n.children.length) {
      layers.push({ d: n.contours.map((c) => contours[c] ?? '').join(''), group: g, erase: n.erase });
    } else {
      const shared = n.together ? group++ : -1;
      for (const child of n.children) walk(child, shared >= 0 ? shared : group++);
    }
  }
  for (const n of roots) walk(n, group++);
  return { layers, points };
}
const current = readFileSync('app/src/components/icons/sfSymbols.ts', 'utf8');
const names = [...current.matchAll(/^  "([A-Za-z0-9]+)": \{/gm)].map((m) => m[1]);
const previous = JSON.parse(current.slice(current.indexOf('{'), current.lastIndexOf('}') + 1).replace(/ as const$/, ''));
const symbols = {};
for (const name of names) {
  const loc = entries.get(name.toLowerCase());
  if (!loc) {
    // Android falls back to the legacy vector when its packed symbol is absent.
    const legacy = previous[name];
    if (legacy.layers) {
      symbols[name] = legacy;
      continue;
    }
    const [, , w, h] = legacy.viewBox.split(' ').map(Number);
    symbols[name] = { viewBox: legacy.viewBox, em: Math.max(w, h) / 0.8,
      layers: [{ d: legacy.paths.join(''), group: 0, erase: false }], stroke: 0.65 };
    console.log('Legacy vector: ' + name);
    continue;
  }
  const { layers, points } = glyph(new Reader(block(loc[0]), loc[1]));
  // Use the outline bounds for consistent sizing. Motion offsets remain in font units (2048/em).
  const xs = points.filter((_, i) => i % 2 === 0), ys = points.filter((_, i) => i % 2 === 1);
  const left = Math.min(...xs), top = Math.min(...ys);
  const width = Math.max(...xs) - left, height = Math.max(...ys) - top;
  if (!width || !height || !layers.length) throw new Error('Invalid glyph: ' + name);
  symbols[name] = { viewBox: `${left} ${top} ${width} ${height}`, em: 2048, layers };
}
writeFileSync('app/src/components/icons/sfSymbols.ts',
  '// Generated from Jetpack_SF_Symbols 1.1.1. See THIRD_PARTY_NOTICES.md.\n' +
  'export const sfSymbols = ' + JSON.stringify(symbols, null, 2) + ' as const;\n');
console.log('Exported ' + names.length + ' Android symbols');
