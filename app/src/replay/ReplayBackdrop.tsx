import { useEffect, useState, type CSSProperties } from 'react';
import { artworkAtPixels } from '@/lib/artwork';

type Hsl = [number, number, number];
const fallback: Hsl[] = [[260, .61, .28], [355, .55, .64], [203, .47, .25], [25, 1, .74]];
const cache = new Map<string, Hsl[]>();
function hsl(r: number, g: number, b: number): Hsl {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (!d) return [0, 0, l];
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
function close(a: Hsl, b: Hsl) {
  const gap = Math.abs(a[0] - b[0]);
  return Math.min(gap, 360 - gap) < 15 && Math.abs(a[2] - b[2]) < .12;
}
export function paletteFromPixels(data: Uint8ClampedArray): Hsl[] {
  const buckets = new Map<string, { rgb: Hsl; count: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const rgb: Hsl = [Math.round(data[i]! / 16) * 16, Math.round(data[i + 1]! / 16) * 16, Math.round(data[i + 2]! / 16) * 16];
    const key = rgb.join(',');
    const bucket = buckets.get(key);
    if (bucket) bucket.count++; else buckets.set(key, { rgb, count: 1 });
  }
  const ranked = [...buckets.values()].sort((a, b) => b.count - a.count).map(({ rgb }) => hsl(...rgb));
  const filtered = ranked.filter(([, s, l]) => s > .15 && l > .12 && l < .88);
  const distinct: Hsl[] = [];
  for (const color of filtered.length ? filtered : ranked) {
    if (!distinct.some((other) => close(color, other))) distinct.push(color);
    if (distinct.length === 4) break;
  }
  if (!distinct.length) return fallback;
  const initial = [...distinct];
  for (let step = 1; distinct.length < 4; step++) {
    const [h, s, l] = initial[(step - 1) % initial.length]!;
    distinct.push([(h + 24 * step) % 360, s, Math.min(.7, Math.max(.2, l + .12 * step))]);
  }
  return distinct;
}

function color([h, s, l]: Hsl, hue: number, alpha = 1) {
  return `hsl(${(h + hue) % 360} ${Math.min(1, s * 1.35) * 100}% ${Math.min(.58, Math.max(.28, l)) * 100}% / ${alpha})`;
}
export function ReplayBackdrop({ artwork, hue }: { artwork: string | null; hue: number }) {
  const [palette, setPalette] = useState<Hsl[]>(fallback);
  useEffect(() => {
    if (!artwork) { setPalette(fallback); return; }
    const known = cache.get(artwork);
    if (known) { setPalette(known); return; }
    setPalette(fallback);
    let active = true;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 32;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(image, 0, 0, 32, 32);
        const next = paletteFromPixels(ctx.getImageData(0, 0, 32, 32).data);
        if (cache.size >= 16) cache.delete(cache.keys().next().value!);
        cache.set(artwork, next);
        if (active) setPalette(next);
      } catch { /* Cross-origin artwork can be unavailable for sampling. */ }
    };
    image.src = artworkAtPixels(artwork, 128);
    return () => { active = false; image.onload = null; };
  }, [artwork]);
  const anchors = ['20% 25%', '80% 20%', '75% 80%', '25% 75%'];
  const layers = palette.map((c, i) => `radial-gradient(ellipse at ${anchors[i]}, ${color(c, hue, .8)}, transparent 62%)`);
  const [h, s] = palette[0]!;
  const style: CSSProperties = { background: `linear-gradient(#0002, #0006), ${layers.join(', ')}, hsl(${(h + hue) % 360} ${s * 100}% 12%)` };
  return <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={style} />;
}
