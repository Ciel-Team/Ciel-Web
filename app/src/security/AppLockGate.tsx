import { useEffect, useRef, useState } from 'react';
import { Outlet } from 'react-router';
import { LockKeyhole } from 'lucide-react';
import { WindowControls } from '@/shell/WindowControls';
import { useCielAccount } from '@/account/cielAccount';
import { useAppLock, validPin, watchAppLock } from './appLock';

/** Keeps the routed interface unmounted until the local PIN is verified. */
export function AppLockGate() {
  const ready = useCielAccount((s) => s.ready);
  const requiredAccount = useCielAccount((s) => s.session?.user.app_lock_enabled === true ? s.session.user.id : null);
  const hydrate = useCielAccount((s) => s.hydrate);
  const refreshAccount = useCielAccount((s) => s.refresh);
  const signOut = useCielAccount((s) => s.signOut);
  const locked = useAppLock((s) => s.locked);
  const enabled = useAppLock((s) => s.enabled);
  const unlock = useAppLock((s) => s.unlock);
  const enable = useAppLock((s) => s.enable);
  const lock = useAppLock((s) => s.lock);
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Keep an already opened player mounted while locked so background playback and history continue.
  const needsSetup = !!requiredAccount && !enabled;
  const gated = locked || needsSetup;
  const [opened, setOpened] = useState(ready && !gated);
  const overlay = useRef<HTMLDivElement>(null);
  const previousRequired = useRef<string | null>(null);
  if (ready && !gated && !opened) setOpened(true);
  useEffect(() => { void hydrate(); }, [hydrate]);
  useEffect(() => {
    const refresh = () => { if (document.visibilityState !== 'hidden') void refreshAccount().catch(() => undefined); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [refreshAccount]);
  useEffect(() => {
    if (requiredAccount && requiredAccount !== previousRequired.current && enabled && opened) lock();
    previousRequired.current = requiredAccount;
  }, [requiredAccount, enabled, opened, lock]);
  useEffect(() => watchAppLock(), []);
  useEffect(() => { if (gated) { setPin(''); setConfirm(''); setError(''); } }, [gated, needsSetup]);
  useEffect(() => {
    if (!gated) return;
    const blockShortcuts = (e: KeyboardEvent) => {
      // Prevent the player's global shortcuts from operating behind the lock screen.
      e.stopImmediatePropagation();
      if (e.key === 'Tab') {
        const items = [...(overlay.current?.querySelectorAll<HTMLElement>('input, button:not(:disabled)') ?? [])];
        if (!items.length) return;
        e.preventDefault();
        const at = items.indexOf(document.activeElement as HTMLElement);
        const next = at < 0 ? (e.shiftKey ? items.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + items.length) % items.length;
        items[next]?.focus();
      }
    };
    const keepFocus = (e: FocusEvent) => {
      if (!overlay.current?.contains(e.target as Node)) overlay.current?.querySelector('input')?.focus();
    };
    window.addEventListener('keydown', blockShortcuts, true);
    window.addEventListener('keyup', blockShortcuts, true);
    document.addEventListener('focusin', keepFocus, true);
    return () => {
      window.removeEventListener('keydown', blockShortcuts, true);
      window.removeEventListener('keyup', blockShortcuts, true);
      document.removeEventListener('focusin', keepFocus, true);
    };
  }, [gated]);
  if (!ready) return null;
  return (
    <>
    {(opened || !gated) && <div className="h-full" inert={gated} aria-hidden={gated || undefined}><Outlet /></div>}
    {gated && <div ref={overlay} role="dialog" aria-modal="true" aria-label={needsSetup ? 'Set up app lock' : 'Ciel is locked'}
      className="fixed inset-0 z-[2147483647] grid place-items-center bg-[#101117] px-6 text-white">
      <div className="absolute inset-x-0 top-0 h-8" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties} />
      <WindowControls />
      <form className="w-full max-w-sm space-y-4 text-center" onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        if (needsSetup && (!validPin(pin) || pin !== confirm)) { setError('Enter matching PINs of 6 to 12 digits.'); return; }
        setBusy(true); setError('');
        void (needsSetup ? enable(pin) : unlock(pin)).catch((e: unknown) => {
          setPin(''); setError(e instanceof Error ? e.message : 'Could not unlock Ciel.');
        }).finally(() => setBusy(false));
      }}>
        <LockKeyhole size={48} className="mx-auto text-white/80" aria-hidden="true" />
        <h1 className="text-3xl font-semibold">{needsSetup ? 'Set up app lock' : 'Ciel is locked'}</h1>
        {needsSetup && <p className="text-sm text-white/70">Your Ciel account requires app lock. Set a PIN for this device to continue.</p>}
        <label className="block text-sm text-white/70">{needsSetup ? 'New app PIN' : 'Enter your app PIN'}
          <input autoFocus type="password" inputMode="numeric" autoComplete={needsSetup ? 'new-password' : 'current-password'} maxLength={12}
            className="mt-2 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-center text-white"
            value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} required />
        </label>
        {needsSetup && <label className="block text-sm text-white/70">Confirm PIN
          <input type="password" inputMode="numeric" autoComplete="new-password" maxLength={12}
            className="mt-2 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-center text-white"
            value={confirm} onChange={(e) => setConfirm(e.target.value.replace(/\D/g, ''))} required />
        </label>}
        <button className="w-full rounded-full bg-white px-5 py-3 font-semibold text-black disabled:opacity-50" disabled={busy || pin.length < 6}>
          {busy ? 'Working…' : needsSetup ? 'Set PIN' : 'Unlock'}
        </button>
        {needsSetup && <button type="button" disabled={busy} className="text-sm text-white/70 underline" onClick={() => {
          setBusy(true); void signOut().catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not sign out.')).finally(() => setBusy(false));
        }}>Sign out instead</button>}
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      </form>
    </div>}
    </>
  );
}
