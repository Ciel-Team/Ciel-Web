/** Public Ciel links follow the paths handled by ciel.party. */
export const CIEL_SITE = 'https://ciel.party';
const idPattern = /^[A-Za-z0-9_-]{1,200}$/;
const videoPattern = /^[A-Za-z0-9_-]{11}$/;
const codePattern = /^[A-Za-z0-9]{6}$/;
const validId = (id: string | null): id is string => Boolean(id && idPattern.test(id));

interface SharePreview {
  title?: string;
  by?: string;
  art?: string | null;
  album?: string | null;
  clip?: string | null;
}

const imageHosts = new Set([
  'lh3.googleusercontent.com', 'yt3.googleusercontent.com', 'yt3.ggpht.com',
  'i.ytimg.com', 'img.youtube.com', 'i.scdn.co', 'resources.tidal.com',
]);
const spotifyClip = /^https:\/\/(?:canvaz|video)\.scdn\.co\/[a-zA-Z0-9_/-][a-zA-Z0-9_./-]*\.cnvs\.mp4$/;
const previewLabel = (value?: string) =>
  value?.replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 120).replace(/[\ud800-\udbff]$/, '');

/** Keep local covers, add-on URLs and credentials out of public links. */
function publicArtwork(raw: string): string | null {
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  if (!imageHosts.has(url.hostname) && !/^is\d+-ssl\.mzstatic\.com$/.test(url.hostname)) return null;
  if (!/^\/[\w~.%!=,/+()-]+$/.test(url.pathname) || /\.(mp4|m3u8|webm|mov|m4v)$/i.test(url.pathname)) return null;
  // Custom playlist covers only load with YouTube's signature, which is dropped here.
  if (url.hostname === 'i.ytimg.com' && url.pathname.startsWith('/pl_c/')) return null;
  const art = url.origin + url.pathname;
  return art.length <= 512 ? art : null;
}

function withPreview(link: string, kind: 'song' | 'album' | 'artist' | 'playlist', preview?: SharePreview): string {
  if (!preview) return link;
  const url = new URL(link);
  const params = url.searchParams;
  const art = preview.art && publicArtwork(preview.art);
  const title = previewLabel(preview.title);
  const by = previewLabel(preview.by);
  if (title) params.set('title', title);
  if (by && kind !== 'artist') params.set('by', by);
  if (art) params.set('art', art);
  if (kind === 'song') {
    const { album, clip } = preview;
    if (album && /^MPREb_[\w-]{1,122}$/.test(album)) params.set('album', album);
    if (clip && clip.length <= 256 && spotifyClip.test(clip) && !/\/\.{1,2}\//.test(clip)) params.set('clip', clip);
  } else if (/^\/browse\/(?!UC|MPREb_|VL)/.test(url.pathname)
    || (kind === 'album' && url.pathname.startsWith('/browse/VLOLAK'))) {
    params.set('kind', kind);
  }
  return url.href;
}

export function shareSong(id: string, preview?: SharePreview): string | null {
  return videoPattern.test(id) ? withPreview(`${CIEL_SITE}/watch?v=${id}`, 'song', preview) : null;
}
export function shareAlbum(id: string, preview?: SharePreview): string | null {
  return validId(id) ? withPreview(`${CIEL_SITE}/browse/${id}`, 'album', preview) : null;
}
export function shareArtist(id: string, preview?: SharePreview): string | null {
  return validId(id) ? withPreview(`${CIEL_SITE}/${id.startsWith('UC') ? 'channel' : 'browse'}/${id}`, 'artist', preview) : null;
}
/** Private playlists cannot be looked up by the website, so the link describes them. */
export function sharePlaylist(id: string, preview?: SharePreview): string | null {
  const list = id.replace(/^VL/, '');
  return validId(list) ? withPreview(`${CIEL_SITE}/playlist?list=${list}`, 'playlist', preview) : null;
}

/** Converts trusted public links and Ciel's desktop handoff to internal routes. */
export function resolveCielLink(raw: string): string | null {
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol === 'ciel:' && url.hostname === 'party') {
    const code = url.pathname.replace(/^\/+|\/+$/g, '') || url.searchParams.get('code') || '';
    if (!codePattern.test(code)) return null;
    const server = url.searchParams.get('server');
    return `/invite/${code.toUpperCase()}${server ? `?server=${encodeURIComponent(server)}` : ''}`;
  }
  if (url.protocol === 'ciel:' && url.hostname === 'open') {
    const target = url.searchParams.get('url');
    if (!target || !/^https:\/\/(?:ciel\.party|web\.ciel\.party)\//i.test(target)) return null;
    return resolveCielLink(target);
  }
  if (url.protocol !== 'https:' || !['ciel.party', 'web.ciel.party'].includes(url.hostname) || url.port || url.username || url.password) return null;
  const path = url.pathname.replace(/\/+$/, '');
  const segments = path.split('/').filter(Boolean);
  const id = segments[1] ?? null;
  if (segments.length === 2 && segments[0] === 'invite' && id && codePattern.test(id)) {
    const server = url.searchParams.get('server');
    return `/invite/${id.toUpperCase()}${server ? `?server=${encodeURIComponent(server)}` : ''}`;
  }
  if (segments.length === 2 && (segments[0] === 'browse' || segments[0] === 'channel') && validId(id)) {
    const kind = segments[0] === 'channel' || id.startsWith('UC') ? 'artist'
      : id.startsWith('MPREb_') ? 'album' : id.startsWith('VL') ? 'playlist' : 'browse';
    return `/${kind}/${id}`;
  }
  if (path === '/playlist') {
    const list = url.searchParams.get('list')?.replace(/^VL/, '') ?? null;
    return validId(list) ? `/playlist/${list}` : null;
  }
  if (path === '/watch') {
    const video = url.searchParams.get('v');
    return video && videoPattern.test(video) ? `/watch?v=${video}` : null;
  }
  if (path === '/search') {
    const query = url.searchParams.get('q')?.trim().slice(0, 200);
    return query ? `/search?q=${encodeURIComponent(query)}` : null;
  }
  return null;
}
