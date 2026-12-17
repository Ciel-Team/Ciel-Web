/** Public Ciel links follow the paths handled by ciel.party. */
export const CIEL_SITE = 'https://ciel.party';
const idPattern = /^[A-Za-z0-9_-]{1,200}$/;
const videoPattern = /^[A-Za-z0-9_-]{11}$/;
const codePattern = /^[A-Za-z0-9]{6}$/;
const validId = (id: string | null): id is string => Boolean(id && idPattern.test(id));

export function shareSong(id: string): string | null {
  return videoPattern.test(id) ? `${CIEL_SITE}/watch?v=${id}` : null;
}
export function shareAlbum(id: string): string | null {
  return validId(id) ? `${CIEL_SITE}/browse/${id}` : null;
}
export function shareArtist(id: string): string | null {
  return validId(id) ? `${CIEL_SITE}/${id.startsWith('UC') ? 'channel' : 'browse'}/${id}` : null;
}
export function sharePlaylist(id: string): string | null {
  const list = id.replace(/^VL/, '');
  return validId(list) ? `${CIEL_SITE}/playlist?list=${list}` : null;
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
