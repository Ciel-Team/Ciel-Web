// Regenerate the small set of vectors used by Ciel from the linked catalog.
// Usage: node scripts/import-sf-symbols.mjs <SF_Symbol_Catalog checkout>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

// The desktop workspace already uses resvg for its app icons.
const require = createRequire(new URL('../desktop/package.json', import.meta.url));
const { Resvg } = require('@resvg/resvg-js');

const root = process.argv[2];
if (!root) throw new Error('Pass the SF_Symbol_Catalog checkout path.');
const names = `MusicNoteHouseFill SquareGrid2x2Fill DotRadiowavesLeftAndRight MusicNoteSquareStackFill
Magnifyingglass Clock MusicMicrophone MusicNote SquareStack Video TextBadgePlus TextBadgeMinus
Sparkles SquareAndArrowUp ArrowUturnBackward TextLineFirstAndArrowtriangleForward
TextLineLastAndArrowtriangleForward ArrowDownCircle ClockArrowTriangleheadCounterclockwiseRotate90
InfoCircle MoonZzz SliderHorizontal3 Waveform Ladybug Line3HorizontalDecrease ArrowDownCircleFill
PlayFill PauseFill ForwardEndFill BackwardEndFill Shuffle Repeat Repeat1 ListBullet QuoteBubble
QuoteBubbleFill Star StarFill SpeakerWave2 SpeakerWave1 SpeakerSlash SpeakerFill AirplayAudio
Gear Person Ellipsis ChevronRight ChevronDown SidebarLeft SidebarRight Plus Heart HeartFill
MusicNoteList RectanglePortraitAndArrowRight Globe ArrowUpCircle MusicNoteList Folder
ArrowLeft ArrowRight Xmark Checkmark CheckmarkCircle SquareGrid2x2
Opticaldisc ExclamationmarkCircle Macwindow ArrowDown ArrowRight ArrowUp ArrowUpRight Waveform Checkmark CheckmarkSquare ChevronDown ChevronLeft ChevronRight ChevronUp ChevronUpChevronDown ArrowDownCircle Movieclapper Clock DocumentOnDocument Cpu Crown TextDocument Film Folder GaugeWithNeedle Globe Headphones ClockArrowTriangleheadCounterclockwiseRotate90 Photo Infinity Character Laptopcomputer SquareStack SquareGrid2x2Fill Link ListBullet MusicNoteList TextBadgePlus CircleDotted RectanglePortraitAndArrowRight ArrowUpLeftAndArrowDownRight Line3Horizontal Microphone ArrowDownRightAndArrowUpLeft Minus Desktopcomputer Ellipsis MusicNote Paintpalette SidebarLeft PauseFill Pencil PipEnter PlayFill PlayCircleFill Plus Puzzlepiece QuoteBubble DotRadiowavesLeftAndRight ArrowClockwise ArrowCounterclockwise Magnifyingglass Gear SliderHorizontal3 SquareAndArrowUp CheckmarkShield Shuffle Iphone Sparkles SpeakerWave2 Square Ipad Trash Person Person2BadgeMinus PersonCropCircle Person2 Video SpeakerSlash WaterWaves Wifi Xmark`.trim().split(/\s+/);
const base = join(root, 'app/src/jvmMain/kotlin/com/sfsymbols/data');
const symbols = {};
for (const name of new Set(names)) {
  const read = (style) => {
    try { return readFileSync(join(base, style, `SF${name}.kt`), 'utf8'); }
    catch (error) { if (error.code === 'ENOENT') return ''; throw error; }
  };
  const parse = (source) => ({
    width: Number(source.match(/viewportWidth = ([\d.]+)f/)?.[1]),
    height: Number(source.match(/viewportHeight = ([\d.]+)f/)?.[1]),
    paths: [...source.matchAll(/addSfPath\("([^"]+)"(?:,\s*fillAlpha = ([\d.]+)f)?\)/g)]
      .map((match) => match[1]),
  });
  const mono = parse(read('monochrome'));
  const dual = parse(read('dualtone'));
  // Dualtone paths are useful for animation only when their union matches
  // the monochrome glyph. Some symbols use a solid background under a
  // foreground detail, which would disappear when both receive the same tint.
  const pixels = ({ width, height, paths }) => new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 ${width} ${height}">${paths.map((d) => `<path d="${d}"/>`).join('')}</svg>`,
  ).render().pixels;
  let symbol = mono.paths.length ? mono : dual;
  if (mono.paths.length && dual.paths.length > 1 && mono.width === dual.width && mono.height === dual.height) {
    const a = pixels(mono);
    const b = pixels(dual);
    let difference = 0;
    for (let i = 3; i < a.length; i += 4) difference += Math.abs(a[i] - b[i]);
    if (difference / (96 * 96 * 255) < 0.008) symbol = dual;
  }
  const { width, height, paths } = symbol;
  if (!width || !height || !paths.length) throw new Error(`Invalid SF${name}`);
  // Android uses a single tint for its semibold symbols. Keep separate paths
  // for the by-layer bounce while retaining that monochrome appearance.
  symbols[name] = { viewBox: `0 0 ${width} ${height}`, paths };
}
writeFileSync('app/src/components/icons/sfSymbols.ts',
  '// Generated from SF_Symbol_Catalog. See THIRD_PARTY_NOTICES.md.\n' +
  `export const sfSymbols = ${JSON.stringify(symbols, null, 2)} as const;\n`);
