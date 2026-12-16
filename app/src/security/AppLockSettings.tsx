import { useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { LiquidSwitch } from '@/components/LiquidSwitch';
import { PageHeader } from '@/components/PageHeader';
import { settingsUi } from '@/pages/settingsStyles';
import { useCielAccount } from '@/account/cielAccount';
import { lockAvailable, useAppLock, validPin, verifyPin } from './appLock';

type Action = 'enable' | 'disable' | 'change' | 'account-on' | 'account-off' | null;

/** Used in Settings and during onboarding. Changes always require the current PIN. */
export function AppLockSettings() {
  const enabled = useAppLock((s) => s.enabled);
  const lock = useAppLock((s) => s.lock);
  const user = useCielAccount((s) => s.session?.user ?? null);
  const updateAccountLock = useCielAccount((s) => s.updateAccountLock);
  const accountRequired = user?.app_lock_enabled === true;
  const [action, setAction] = useState<Action>(null);
  const [current, setCurrent] = useState('');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const reset = () => { setAction(null); setCurrent(''); setPin(''); setConfirm(''); setError(''); };
  const start = (next: Action) => { reset(); setAction(next); };
  const submit = async () => {
    if (busy || !action) return;
    if ((action === 'enable' || action === 'change') && (!validPin(pin) || pin !== confirm)) {
      setError('Enter matching PINs of 6 to 12 digits.'); return;
    }
    setBusy(true); setError('');
    try {
      const store = useAppLock.getState();
      if (action === 'enable') await store.enable(pin);
      else if (action === 'disable') await store.disable(current);
      else if (action === 'change') await store.change(current, pin);
      else {
        await verifyPin(current);
        await updateAccountLock(action === 'account-on');
      }
      reset();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update app lock.'); }
    finally { setBusy(false); }
  };
  const field = 'w-full rounded-xl border border-white/20 bg-black/20 px-3 py-2 text-primary';
  const pinField = (label: string, value: string, update: (v: string) => void, autocomplete: string) => (
    <label className="block space-y-1 text-sm">{label}
      <input type="password" inputMode="numeric" autoComplete={autocomplete} maxLength={12} className={field}
        value={value} onChange={(e) => update(e.target.value.replace(/\D/g, ''))} required />
    </label>
  );
  return (
    <section className={settingsUi.group}>
      <div className="flex items-center justify-between gap-4 px-4 py-4">
        <div className="flex items-center gap-3">
          <LockKeyhole size={20} aria-hidden="true" />
          <div><div className="font-semibold">App lock</div><p className="text-sm text-secondary">Require a local PIN when Ciel opens or resumes.</p></div>
        </div>
        <LiquidSwitch checked={enabled} disabled={accountRequired || (!lockAvailable() && !enabled)} onChange={(on) => start(on ? 'enable' : 'disable')} />
      </div>
      {!lockAvailable() && <p className="px-4 pb-3 text-sm text-secondary">App lock requires HTTPS or another secure context.</p>}
      {accountRequired && <p className="px-4 pb-3 text-sm text-secondary">Your Ciel account requires app lock on this device.</p>}
      {user && <div className="flex items-center justify-between gap-4 border-t border-white/10 px-4 py-4">
        <div><div className="font-semibold">Require lock for Ciel account</div>
          <p className="text-sm text-secondary">{enabled ? 'Require a device lock on every signed-in device.' : 'Set a local PIN first to enable this setting.'}</p></div>
        <LiquidSwitch checked={accountRequired} disabled={!enabled || busy} onChange={(on) => start(on ? 'account-on' : 'account-off')} />
      </div>}
      {enabled && !action && <div className="flex flex-wrap gap-3 px-4 pb-4">
        <button className={settingsUi.secondaryButton} onClick={() => start('change')}>Change PIN</button>
        <button className={settingsUi.secondaryButton} onClick={lock}>Lock now</button>
      </div>}
      {action && <form className="space-y-3 border-t border-white/10 px-4 py-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <h3 className="font-semibold">{action === 'enable' ? 'Set your PIN' : action === 'disable' ? 'Disable app lock' : action === 'change' ? 'Change your PIN' : action === 'account-on' ? 'Enable account lock' : 'Disable account lock'}</h3>
        {action !== 'enable' && pinField('Current PIN', current, setCurrent, 'current-password')}
        {(action === 'enable' || action === 'change') && <>
          {pinField('New PIN', pin, setPin, 'new-password')}
          {pinField('Confirm PIN', confirm, setConfirm, 'new-password')}
        </>}
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <div className="flex gap-2">
          <button className={settingsUi.primaryButton} disabled={busy}>{busy ? 'Saving…' : 'Confirm'}</button>
          <button type="button" className={settingsUi.secondaryButton} disabled={busy} onClick={reset}>Cancel</button>
        </div>
      </form>}
      <p className="px-4 pb-4 text-sm text-secondary">This device uses a local PIN, stored as a salted hash. Anyone with access to browser or app data can bypass this screen. Use your device’s own lock for stronger protection.</p>
    </section>
  );
}

export default function AppLockSettingsPage() {
  return <div className={settingsUi.centered}>
    <PageHeader title="App lock" back fallback="/settings" />
    <div className={settingsUi.body}><AppLockSettings /></div>
  </div>;
}
