import { storyHeadline, storyArtwork, STORY_HUES } from './ReplayStoryContent';
import { paletteFromPixels } from './ReplayBackdrop';
import { listeningSince, replayPeriodLabel, formatListening, type ReplaySummary } from './model';
import type { StoryPage } from './cards';

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    const finish = (value: HTMLImageElement | null) => {
      clearTimeout(timer); image.onload = image.onerror = null; resolve(value);
    };
    const timer = setTimeout(() => finish(null), 5000);
    image.onload = () => finish(image);
    image.onerror = () => finish(null);
    image.src = url;
  });
}

/** Render a shareable Replay picture in the current story's orientation. */
export async function renderReplayPoster(summary: ReplaySummary, page: StoryPage | null,
  holder: string, sessions: Parameters<typeof listeningSince>[0], wide = false): Promise<Blob> {
  const songs = summary.songs.slice(0, 5), artists = summary.artists.slice(0, 5), albums = summary.albums.slice(0, 3);
  const urls = [...new Set([...songs, ...artists, ...albums].map((r) => r.artwork).filter((u): u is string => !!u))];
  const images = new Map(await Promise.all(urls.map(async (url) => [url, await loadImage(url)] as const)));
  const canvas = document.createElement('canvas');
  const width = wide ? 1920 : 1080, height = wide ? 1080 : 1920;
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image rendering is unavailable');
  let colors: [number, number, number][] = [[260, .61, .28], [355, .55, .64], [203, .47, .25], [25, 1, .74]];
  const lead = images.get(page ? storyArtwork(summary, page) ?? '' : songs[0]?.artwork ?? '');
  if (lead) {
    try {
      const sample = document.createElement('canvas'); sample.width = sample.height = 32;
      const paint = sample.getContext('2d')!;
      paint.drawImage(lead, 0, 0, 32, 32);
      colors = paletteFromPixels(paint.getImageData(0, 0, 32, 32).data);
    } catch { /* A missing artwork palette uses the default colors. */ }
  }
  const hue = page ? STORY_HUES[page] : 0;
  const shade = ([h, s, l]: [number, number, number], alpha = 1) =>
    `hsl(${(h + hue) % 360} ${s * 100}% ${l * 100}% / ${alpha})`;
  ctx.fillStyle = shade([colors[0]![0], colors[0]![1], .10]); ctx.fillRect(0, 0, width, height);
  [[.2, .16], [.84, .22], [.76, .66], [.18, .78]].forEach(([x, y], i) => {
    const glow = ctx.createRadialGradient(x! * width, y! * height, 0, x! * width, y! * height, 1026);
    glow.addColorStop(0, shade(colors[i]!, .82)); glow.addColorStop(1, shade(colors[i]!, 0));
    ctx.fillStyle = glow; ctx.fillRect(0, 0, width, height);
  });
  const shadeLayer = ctx.createLinearGradient(0, 0, 0, height);
  shadeLayer.addColorStop(0, '#0008'); shadeLayer.addColorStop(.42, '#0005'); shadeLayer.addColorStop(1, '#000c');
  ctx.fillStyle = shadeLayer; ctx.fillRect(0, 0, width, height);

  const text = (value: string, x: number, y: number, size: number, color = '#fff', bold = false) => {
    ctx.font = `${bold ? 'bold ' : ''}${size}px sans-serif`; ctx.fillStyle = color; ctx.fillText(value, x, y);
  };
  const fit = (value: string, width: number, size: number, bold = false) => {
    ctx.font = `${bold ? 'bold ' : ''}${size}px sans-serif`;
    if (ctx.measureText(value).width <= width) return value;
    let s = value;
    while (s && ctx.measureText(s + '…').width > width) s = s.slice(0, -1);
    return s + '…';
  };
  const art = (url: string | null, title: string, x: number, y: number, size: number, circle = false) => {
    ctx.save(); ctx.beginPath();
    if (circle) ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    else ctx.roundRect(x, y, size, size, 10);
    ctx.clip();
    const image = url ? images.get(url) : null;
    if (image) {
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, x, y, size, size);
    } else {
      ctx.fillStyle = '#ffffff26'; ctx.fillRect(x, y, size, size);
      text(title.slice(0, 1).toUpperCase(), x + size * .32, y + size * .68, size * .45, '#fff', true);
    }
    ctx.restore();
  };
  if (wide) {
    text(`Replay · ${replayPeriodLabel(summary.period)}`, 80, 100, 42, '#fff', true);
    ctx.textAlign = 'right'; text('Ciel', 1840, 100, 42, '#fff', true); ctx.textAlign = 'left';
    const since = listeningSince(sessions);
    text(`${holder || 'Ciel Listener'}${since ? ` · Listening since ${since}` : ''}`, 80, 150, 26, '#ffffff99');
    const rows = page === 'songs' ? songs : page === 'artists' ? artists : page === 'albums' ? albums : null;
    if (rows) {
      text(page === 'songs' ? 'TOP SONGS' : page === 'artists' ? 'TOP ARTISTS' : 'TOP ALBUMS', 80, 210, 28, '#ffffffb3', true);
      const lead = rows[0];
      if (lead) {
        art(lead.artwork, lead.title, 80, 240, 490, page === 'artists');
        text(fit(lead.title, 1100, 62, true), 630, 330, 62, '#fff', true);
        if (lead.subtitle) text(fit(lead.subtitle, 1100, 34), 630, 382, 34, '#ffffffb3');
        text(formatListening(lead.ms), 630, 430, 30, '#ffffff99');
      }
      rows.slice(1).forEach((row, i) => {
        const y = 490 + i * 112;
        text(String(i + 2), 630, y + 48, 32, '#ffffff99', true);
        art(row.artwork, row.title, 686, y, 80, page === 'artists');
        text(fit(row.title, 780, 36, true), 800, y + 38, 36, '#fff', true);
        text(formatListening(row.ms), 800, y + 74, 26, '#ffffff99');
      });
    } else if (page === 'habits') {
      text('LISTENING SHAPE', 80, 235, 36, '#ffffffb3', true);
      const stats = [
        ['Songs', String(summary.songs.length)], ['Artists', String(summary.artists.length)],
        ['Albums', String(summary.albums.length)], ['Peak hour', summary.peakHour === null ? '—' : `${summary.peakHour}:00`],
        ['Busiest day', summary.busiestDay === null ? '—' : new Date(summary.busiestDay).toLocaleDateString('en-US')],
      ];
      stats.forEach(([label, value], i) => {
        const x = 80 + (i % 3) * 600, y = 360 + Math.floor(i / 3) * 260;
        text(value!, x, y, 64, '#fff', true);
        text(label!, x, y + 48, 30, '#ffffff99');
      });
    } else {
      text(Math.floor(summary.totalMs / 60_000).toLocaleString('en-US'), 80, 320, 110, '#fff', true);
      text('MINUTES OF MUSIC', 80, 370, 28, '#ffffffb3', true);
      text(`${summary.plays} plays · ${summary.songs.length} songs · ${summary.artists.length} artists`, 80, 420, 30, '#ffffff99');
      [songs, artists, albums].forEach((list, col) => {
        const x = 80 + col * 600;
        text(['TOP SONGS', 'TOP ARTISTS', 'TOP ALBUMS'][col]!, x, 520, 28, '#ffffffb3', true);
        list.slice(0, 4).forEach((row, i) => {
          const y = 552 + i * 100;
          art(row.artwork, row.title, x, y, 76, col === 1);
          text(fit(row.title, 440, 32, true), x + 96, y + 34, 32, '#fff', true);
          text(formatListening(row.ms), x + 96, y + 66, 24, '#ffffff99');
        });
      });
    }
    text('COUNTED ON DEVICE WITH CIEL', 80, 1030, 24, '#ffffff73', true);
    return new Promise((resolve, reject) => canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error('Image export failed')), 'image/png'));
  }
  text(`Replay · ${replayPeriodLabel(summary.period)}`, 72, 132, 46, '#fff', true);
  ctx.textAlign = 'right'; text('Ciel', 1008, 132, 46, '#ffffffe6', true); ctx.textAlign = 'left';
  const since = listeningSince(sessions);
  text(` ${holder || 'Ciel Listener'}${since ? ` · Listening since ${since}` : ''}`.toUpperCase(), 72, 182, 24, '#ffffff8c', true);
  if (!page) {
    text(Math.floor(summary.totalMs / 60_000).toLocaleString('en-US'), 72, 420, 148, '#fff', true);
    text('MINUTES OF MUSIC', 72, 476, 30, '#ffffffb3', true);
    text(`${summary.plays} plays · ${summary.songs.length} songs · ${summary.artists.length} artists`, 72, 532, 30, '#ffffff99');
    text('TOP SONGS', 72, 620, 28, '#ffffffb3', true);
    text('TOP ARTISTS', 558, 620, 28, '#ffffffb3', true);
    [songs, artists].forEach((rows, col) => rows.forEach((row, i) => {
      const x = col ? 558 : 72, y = 674 + i * 116;
      text(String(i + 1), x, y + 57, 34, i ? '#ffffff73' : '#fa2d48', true);
      art(row.artwork, row.title, x + 44, y, 84, col === 1);
      text(fit(row.title, 310, 30, true), x + 148, y + 36, 30, '#fff', true);
      text(fit(formatListening(row.ms), 310, 25), x + 148, y + 72, 25, '#ffffff99');
    }));
    if (albums.length) {
      text('TOP ALBUMS', 72, 1300, 28, '#ffffffb3', true);
      albums.forEach((row, i) => {
        const x = 72 + i * 368;
        art(row.artwork, row.title, x, 1340, 200);
        text(fit(row.title, 200, 25, true), x, 1578, 25, '#fff', true);
        text(fit(row.subtitle ?? formatListening(row.ms), 200, 22), x, 1610, 22, '#ffffff8c');
      });
    }
  } else {
    const runs = storyHeadline(summary, page);
    let x = 72, y = 388;
    for (const [i, run] of runs.entries()) for (const word of run.match(/\S+\s*|\s+/g) ?? []) {
      ctx.font = `${i === 1 ? 'bold ' : ''}88px sans-serif`;
      const width = ctx.measureText(word).width;
      if (x > 72 && x + width > 1008) { x = 72; y += 108; }
      ctx.fillStyle = i === 1 ? '#fff' : '#ffffff9e'; ctx.fillText(word, x, y); x += width;
    }
    const top = y + 80;
    if (page === 'intro' || page === 'minutes') {
      const square = [...new Set(songs.map((r) => r.artwork).filter((u): u is string => !!u))].slice(0, 3);
      const faces = [...new Set(artists.map((r) => r.artwork).filter((u): u is string => !!u))].filter((u) => !square.includes(u)).slice(0, 3);
      square.forEach((url, i) => {
        const [fx, fy, size] = [[.22, .30, 500], [.02, .06, 260], [.66, 0, 215]][i]!;
        art(url, '', 72 + 936 * fx!, top + 900 * fy!, size!);
      });
      faces.forEach((url, i) => {
        const [fx, fy, size] = [[0, .62, 185], [.72, .32, 225], [.46, .76, 200]][i]!;
        art(url, '', 72 + 936 * fx!, top + 900 * fy!, size!, true);
      });
    } else if (page === 'songs' || page === 'artists' || page === 'albums') {
      const rows = page === 'songs' ? songs : page === 'artists' ? artists : albums;
      const lead = rows[0];
      if (lead) {
        art(lead.artwork, lead.title, 72, top, 348, page === 'artists');
        text(fit(lead.title, 570, 78, true), 468, top + 86, 78, '#fff', true);
        if (lead.subtitle) text(fit(lead.subtitle, 570, 50), 468, top + 148, 50, '#ffffffb3');
        text(formatListening(lead.ms), 468, top + 210, 44, '#ffffff8c');
      }
      rows.slice(1).forEach((row, i) => {
        const y = top + 438 + i * 148;
        text(String(i + 2), 72, y + 72, 44, '#ffffff73', true);
        art(row.artwork, row.title, 134, y, 108, page === 'artists');
        text(fit(row.title, 580, 48, true), 270, y + 72, 48, '#fff', true);
        text(formatListening(row.ms), 850, y + 72, 38, '#ffffff80');
      });
    } else {
      const rows: [string, string][] = page === 'habits'
        ? [['Different albums', String(summary.albums.length)], ['Busiest day', summary.busiestDay ? new Date(summary.busiestDay).toLocaleDateString('en-US') : '—'],
          ['Your listening hours', summary.peakHour === null ? '—' : `${summary.peakHour}:00`]]
        : [['Minutes', String(Math.floor(summary.totalMs / 60_000))], ['Top song', songs[0]?.title ?? '—'],
          ['Top artist', artists[0]?.title ?? '—'], ['Top album', albums[0]?.title ?? '—']];
      rows.forEach(([label, value], i) => {
        text(label, 72, top + 70 + i * 110, 42, '#ffffff99');
        text(fit(value, 600, 52, true), 390, top + 70 + i * 110, 52, '#fff', true);
      });
    }
  }
  text('COUNTED ON DEVICE WITH CIEL', 72, 1856, 24, '#ffffff73', true);
  return new Promise((resolve, reject) => canvas.toBlob(
    (blob) => blob ? resolve(blob) : reject(new Error('Image export failed')), 'image/png'));
}
