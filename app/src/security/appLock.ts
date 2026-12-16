import { create } from 'zustand';

const CONFIG = 'ciel:app-lock:v1';
const ATTEMPTS = 'ciel:app-lock-attempts';
const ITERATIONS = 600_000;
export const validPin = (pin: string) => /^\d{6,12}$/.test(pin);
export const lockAvailable = () => typeof crypto !== 'undefined' && !!crypto.subtle && !!crypto.getRandomValues;

interface LockRecord { version: 1; salt: string; hash: string }
interface Attempts { count: number; retryAt: number }
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (v) => parseInt(v, 16));
function record(): LockRecord | null {
  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(CONFIG);
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as LockRecord;
    if (value.version === 1 && /^[\da-f]{32}$/.test(value.salt) && /^[\da-f]{64}$/.test(value.hash)) return value;
  } catch { /* Corrupt records remain locked until site data is cleared. */ }
  return { version: 1, salt: '', hash: '' };
}
function attempts(): Attempts {
  try {
    const a = JSON.parse(localStorage.getItem(ATTEMPTS) ?? '{}') as Partial<Attempts>;
    return { count: Number.isSafeInteger(a.count) && a.count! >= 0 ? a.count! : 0,
      retryAt: typeof a.retryAt === 'number' && Number.isFinite(a.retryAt) ? a.retryAt : 0 };
  } catch { return { count: 0, retryAt: 0 }; }
}
async function derive(pin: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, key, 256);
  return hex(new Uint8Array(bits));
}
function equal(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Verifies the local PIN and persists retry delays across reloads. */
export async function verifyPin(pin: string): Promise<void> {
  const saved = record();
  if (!saved?.salt || !saved.hash) throw new Error('The local lock record is unavailable.');
  if (!lockAvailable()) throw new Error('A secure browser context is required.');
  const a = attempts();
  if (a.retryAt > Date.now()) throw new Error(`Try again in ${Math.ceil((a.retryAt - Date.now()) / 1000)} seconds.`);
  const hash = validPin(pin) ? await derive(pin, unhex(saved.salt)) : '';
  const current = record();
  if (!current || current.salt !== saved.salt || current.hash !== saved.hash) throw new Error('App lock changed. Try again.');
  if (!equal(hash, saved.hash)) {
    const count = a.count + 1;
    const delay = count < 5 ? 0 : Math.min(300_000, 30_000 * 2 ** Math.min(4, count - 5));
    localStorage.setItem(ATTEMPTS, JSON.stringify({ count, retryAt: Date.now() + delay }));
    throw new Error(delay ? `Incorrect PIN. Try again in ${Math.ceil(delay / 1000)} seconds.` : 'Incorrect PIN.');
  }
  localStorage.removeItem(ATTEMPTS);
}

let lockGeneration = 0;
interface LockState {
  enabled: boolean; locked: boolean;
  lock: () => void;
  unlock: (pin: string) => Promise<void>;
  enable: (pin: string) => Promise<void>;
  disable: (pin: string) => Promise<void>;
  change: (oldPin: string, newPin: string) => Promise<void>;
  reload: () => void;
}
const initial = record() !== null;
async function writePin(pin: string) {
  if (!validPin(pin)) throw new Error('Use 6 to 12 digits.');
  if (!lockAvailable()) throw new Error('App lock requires a secure browser context.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(pin, salt);
  localStorage.setItem(CONFIG, JSON.stringify({ version: 1, salt: hex(salt), hash } satisfies LockRecord));
  localStorage.removeItem(ATTEMPTS);
}
export const useAppLock = create<LockState>((set) => ({
  enabled: initial, locked: initial,
  lock: () => { lockGeneration++; if (record()) set({ enabled: true, locked: true }); },
  unlock: async (pin) => {
    const generation = lockGeneration;
    await verifyPin(pin);
    if (generation !== lockGeneration || document.visibilityState === 'hidden') throw new Error('Unlock again when Ciel is visible.');
    set({ locked: false });
  },
  enable: async (pin) => {
    if (record()) throw new Error('App lock is already enabled.');
    await writePin(pin);
    set({ enabled: true, locked: document.visibilityState === 'hidden' });
  },
  disable: async (pin) => {
    await verifyPin(pin);
    localStorage.removeItem(CONFIG); localStorage.removeItem(ATTEMPTS);
    set({ enabled: false, locked: false });
  },
  change: async (oldPin, newPin) => { await verifyPin(oldPin); await writePin(newPin); set({ enabled: true }); },
  reload: () => {
    const enabled = record() !== null;
    lockGeneration++;
    set({ enabled, locked: enabled });
  },
}));

export function watchAppLock(): () => void {
  const onVisibility = () => { if (document.visibilityState === 'hidden') useAppLock.getState().lock(); };
  const onBlur = () => useAppLock.getState().lock();
  const onStorage = (event: StorageEvent) => { if (event.key === CONFIG || event.key === null) useAppLock.getState().reload(); };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('storage', onStorage);
  // Electron can stay visible while another application takes focus.
  const desktop = !!(window as { cielDesktop?: unknown }).cielDesktop;
  if (desktop) window.addEventListener('blur', onBlur);
  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('storage', onStorage);
    if (desktop) window.removeEventListener('blur', onBlur);
  };
}
