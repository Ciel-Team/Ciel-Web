import { sanitizeServerUrl } from './invite';

export const CIEL_PARTY_SERVER = 'https://listen.ciel.party';

export function resolvePartyServer(configured?: string | null): string {
  return sanitizeServerUrl(configured) ?? CIEL_PARTY_SERVER;
}
