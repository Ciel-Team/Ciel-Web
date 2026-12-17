import { networkInterfaces, type NetworkInterfaceInfo } from 'node:os';

/** Prefer physical LAN adapters; keep alternatives available for manual selection. */
export function lanAddresses(interfaces: ReturnType<typeof networkInterfaces>, isLocal: (host: string) => boolean): string[] {
  const candidates: { address: string; rank: number }[] = [];
  for (const [name, entries] of Object.entries(interfaces)) for (const entry of (entries ?? []) as NetworkInterfaceInfo[]) {
    if (entry.internal || entry.family !== 'IPv4' || !isLocal(entry.address)) continue;
    const virtual = /virtual|vethernet|docker|vpn|tunnel|tap|tun|wsl|loopback|tailscale|hyper-v/i.test(name);
    const physical = /wi-?fi|wlan|wireless|ethernet|en\d|eth\d/i.test(name);
    candidates.push({ address: entry.address, rank: virtual ? 2 : physical ? 0 : 1 });
  }
  return [...new Set(candidates.sort((a, b) => a.rank - b.rank).map((c) => c.address))];
}
