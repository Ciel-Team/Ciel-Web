export interface PairingInvite { host: string; port: number; code: string }

/** Pairing is restricted to IPv4 addresses on the local network. */
export function isLocalHost(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4 || parts.some((part) => !/^(0|[1-9]\d{0,2})$/.test(part) || Number(part) > 255)) return false;
  const [a, b] = parts.map(Number);
  return a === 10 || a === 192 && b === 168 || a === 172 && b! >= 16 && b! <= 31 || a === 127;
}

export function pairingUrl(invite: PairingInvite, name: string): string {
  const url = new URL('https://ciel.party/pair');
  url.searchParams.set('h', invite.host); url.searchParams.set('p', String(invite.port));
  url.searchParams.set('c', invite.code); url.searchParams.set('n', name);
  return url.toString();
}

/** Read the same invite format Android shares, without making a web request. */
export function parsePairingInvite(input: string): PairingInvite | null {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== 'https:' || url.host !== 'ciel.party' || url.pathname !== '/pair' || url.username || url.password) return null;
    const host = url.searchParams.get('h') ?? '';
    const rawPort = url.searchParams.get('p') ?? '';
    const port = Number(rawPort), code = url.searchParams.get('c') ?? '';
    return isLocalHost(host) && /^\d{1,5}$/.test(rawPort) && port > 0 && port <= 65535 && /^\d{6}$/.test(code)
      ? { host, port, code } : null;
  } catch { return null; }
}
