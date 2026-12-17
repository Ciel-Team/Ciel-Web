// Tests use local fixtures and explicit mocks. Prevent accidental service calls.
const blockedFetch: typeof fetch = async () => { throw new Error('Network disabled in tests'); };
Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: blockedFetch });
if (typeof window !== 'undefined') {
  window.fetch = blockedFetch;
  // Node's experimental web storage can shadow the DOM's storage in newer runtimes.
  for (const key of ['localStorage', 'sessionStorage'] as const) {
    Object.defineProperty(globalThis, key, { configurable: true, value: window[key] });
  }
}
