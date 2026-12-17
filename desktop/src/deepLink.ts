/** Convert only supported Ciel links into local application routes. */
export function deepLinkRoute(raw: string): string | null {
  if (raw.length > 4096) return null;
  try {
    const url = new URL(raw);
    if (url.username || url.password || url.port) return null;
    let parts: string[];
    if (url.protocol === 'ciel:') {
      parts = [url.hostname, ...url.pathname.split('/').filter(Boolean)].filter(Boolean);
    } else if (url.protocol === 'https:' && url.hostname.toLowerCase() === 'ciel.party') {
      parts = url.pathname.split('/').filter(Boolean);
    } else return null;
    const [kind, id] = parts;
    const validId = (value: string | undefined) => !!value && /^[A-Za-z0-9_-]{1,128}$/.test(value);
    if (kind === 'watch' && parts.length === 1) {
      const video = url.searchParams.get('v');
      if (video && /^[\w-]{11}$/.test(video)) return '/watch?v=' + encodeURIComponent(video);
    }
    if (kind === 'playlist' && parts.length === 1) {
      const list = url.searchParams.get('list') ?? undefined;
      if (validId(list)) return '/playlist/' + encodeURIComponent(list!.startsWith('VL') ? list! : 'VL' + list);
    }
    if ((kind === 'browse' || kind === 'channel') && parts.length === 2 && validId(id))
      return '/browse/' + encodeURIComponent(id!);
    if ((kind === 'invite' || kind === 'party') && parts.length === 2 && /^[A-Za-z0-9]{6}$/.test(id ?? '')) {
      const server = url.searchParams.get('server');
      const query = server ? '?' + new URLSearchParams({ server }).toString() : '';
      return '/invite/' + id!.toUpperCase() + query;
    }
  } catch { /* Ignore malformed URLs. */ }
  return null;
}

export function deepLinkArgument(args: string[]): string | null {
  return args.map(deepLinkRoute).find((route) => route !== null) ?? null;
}
