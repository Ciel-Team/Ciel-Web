import { randomUUID } from 'node:crypto';
import type { AddonRelayResponse, ConnectSnapshot, SessionMessage } from '@ciel/shared/connect';

/** Only ask a connected phone for endpoints belonging to an addon it advertised. */
export function matchesAddonRelayUrl(raw: string, base: string): boolean {
  try {
    const url = new URL(raw), root = new URL(base);
    if (url.protocol !== 'https:' || url.origin !== root.origin || url.username || url.password) return false;
    for (const [key, value] of root.searchParams) if (url.searchParams.getAll(key).filter((v) => v === value).length === 0) return false;
    const prefix = root.pathname.replace(/\/+$/, '');
    if (url.hostname === 'signature.ciel.party' && !prefix) return ['/v1/health', '/v1/signatures'].includes(url.pathname);
    if (!url.pathname.startsWith(`${prefix}/`)) return false;
    return /^(?:manifest\.json|search|stream\/[^/]+)$/.test(url.pathname.slice(prefix.length + 1));
  } catch { return false; }
}

type Transport = { snapshot(): ConnectSnapshot; send(id: string, message: SessionMessage): boolean };

export class AddonRelay {
  private pending = new Map<string, { peer: string; finish: (response: AddonRelayResponse | null) => void }>();
  constructor(private readonly transport: Transport) {}

  request(url: string): Promise<AddonRelayResponse | null> {
    const peer = this.transport.snapshot().devices.find((device) => device.connected && device.addonRelayVersion === 1 && (
      device.addons?.some((addon) => addon.kind !== 'module' && addon.relayEnabled === true && matchesAddonRelayUrl(url, addon.url)) ||
      matchesAddonRelayUrl(url, 'https://signature.ciel.party')
    ));
    if (!peer || this.pending.size >= 32) return Promise.resolve(null);
    const id = randomUUID();
    return new Promise((resolve) => {
      const finish = (response: AddonRelayResponse | null) => {
        clearTimeout(timer);
        this.pending.delete(id);
        resolve(response);
      };
      const timer = setTimeout(() => finish(null), 45000);
      this.pending.set(id, { peer: peer.id, finish });
      if (!this.transport.send(peer.id, { t: 'addonRelayRequest', id, url })) finish(null);
    });
  }

  receive(peer: string, response: AddonRelayResponse): void {
    const pending = this.pending.get(response.id);
    if (!pending || pending.peer !== peer) return;
    if (!Number.isInteger(response.status) || response.status < 100 || response.status > 599 ||
      typeof response.body !== 'string' || response.body.length > 4_000_000) return pending.finish(null);
    pending.finish(response);
  }

  cancelDisconnected(): void {
    const connected = new Set(this.transport.snapshot().devices.filter((d) => d.connected).map((d) => d.id));
    for (const pending of this.pending.values()) if (!connected.has(pending.peer)) pending.finish(null);
  }
}

let relay: AddonRelay | null = null;
export function setAddonRelay(value: AddonRelay): void { relay = value; }
export function requestPhoneAddon(url: string): Promise<AddonRelayResponse | null> {
  return relay?.request(url) ?? Promise.resolve(null);
}
export function receivePhoneAddon(peer: string, response: AddonRelayResponse): void { relay?.receive(peer, response); }
export function cancelDisconnectedAddons(): void { relay?.cancelDisconnected(); }
