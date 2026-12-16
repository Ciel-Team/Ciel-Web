import { useEffect, useRef, useState } from 'react';
import { UserRound } from 'lucide-react';
import { useCielAccount } from '@/account/cielAccount';
import { NAME_LIMIT, photoData, readIdentity, saveIdentity } from '@/onboarding/identity';
import { settingsUi } from './settingsStyles';

/** The profile used on this device, including when there is no Ciel account. */
export function LocalProfileSection() {
  const account = useCielAccount();
  const [initial] = useState(readIdentity);
  const [name, setName] = useState(account.session?.user.name ?? initial.name);
  const [avatar, setAvatar] = useState<string | null>(account.session?.user.avatar ?? initial.avatar);
  const [changed, setChanged] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const dirty = useRef(false);
  useEffect(() => {
    if (!account.session || dirty.current) return;
    setName(account.session.user.name);
    setAvatar(account.session.user.avatar ?? null);
  }, [account.session]);
  const save = async () => {
    const chosen = name.trim();
    if (!chosen) return;
    setBusy(true);
    try {
      if (account.session) await account.updateIdentity(chosen, changed ? avatar : undefined);
      saveIdentity({ name: chosen, avatar });
      setName(chosen);
      setChanged(false);
      dirty.current = false;
      setMessage('Profile saved.');
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not save your profile.'); }
    finally { setBusy(false); }
  };
  return (
    <section className={`${settingsUi.group} mb-3`} aria-label="Your Ciel profile">
      <div className="flex items-center gap-3 px-4 py-4">
        <button type="button" aria-label="Choose profile photo" onClick={() => input.current?.click()}
          className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-quaternary text-secondary">
          {avatar ? <img src={avatar} alt="" className="size-full object-cover" referrerPolicy="no-referrer" /> : <UserRound size={24} />}
        </button>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => {
          const file = e.target.files?.[0]; e.target.value = '';
          if (file) void photoData(file).then((data) => { dirty.current = true; setAvatar(data); setChanged(true); setMessage(''); },
            (error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not read that photo.'));
        }} />
        <label className="min-w-0 flex-1">
          <span className="mb-1 block type-callout text-secondary">Your name</span>
          <input value={name} maxLength={NAME_LIMIT} onChange={(e) => { dirty.current = true; setName(e.target.value); }} className={`${settingsUi.inputWide} w-full`} />
        </label>
      </div>
      <div className="flex gap-2 px-4 pb-4">
        <button className={settingsUi.primaryButton} disabled={!name.trim() || busy} onClick={() => void save()}>Save profile</button>
        {avatar && <button className={settingsUi.secondaryButton} onClick={() => { dirty.current = true; setAvatar(null); setChanged(true); }}>Remove photo</button>}
      </div>
      {message && <p role="status" className="px-4 pb-3 type-callout text-secondary">{message}</p>}
    </section>
  );
}
