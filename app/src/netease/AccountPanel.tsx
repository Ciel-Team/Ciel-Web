import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import qrcode from 'qrcode-generator';
import { desktop } from '@/desktop';
import { settingsUi } from '@/pages/settingsStyles';

function QrCode({ value }: { value: string }) {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value); qr.make();
    const size = qr.getModuleCount();
    let path = '';
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
      if (qr.isDark(y, x)) path += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
    return { size: size + 8, path };
  }, [value]);
  return <svg role="img" aria-label="NetEase sign-in QR code" className="size-52 bg-white" viewBox={'0 0 ' + size + ' ' + size}>
    <path d={path} fill="black" />
  </svg>;
}

export function NetEaseAccountPanel() {
  const api = desktop?.netease;
  const client = useQueryClient();
  const account = useQuery({ queryKey: ['netease', 'account'], queryFn: () => api!.account(), enabled: !!api });
  const [url, setUrl] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!api || !url) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const state = await api.poll();
        if (!active) return;
        if (state === 'signed-in') {
          setUrl(''); setMessage('Signed in.');
          await client.invalidateQueries({ queryKey: ['netease', 'account'] });
        } else if (state === 'expired') { setUrl(''); setMessage('Code expired. Request a new one.'); }
        else { setMessage(state === 'scanned' ? 'Confirm on your phone.' : 'Scan with NetEase Cloud Music.'); timer = setTimeout(poll, 2000); }
      } catch (e) {
        if (active) { setUrl(''); setMessage(e instanceof Error ? e.message : 'Sign-in failed.'); }
      }
    };
    timer = setTimeout(poll, 2000);
    return () => { active = false; clearTimeout(timer); void api.cancel(); };
  }, [api, url, client]);
  if (!api) return null;
  const start = async () => {
    setBusy(true); setMessage('');
    try { setUrl(await api.start()); } catch (e) { setMessage(e instanceof Error ? e.message : 'Sign-in failed.'); }
    finally { setBusy(false); }
  };
  const signOut = async () => {
    setBusy(true); setMessage('');
    try { await api.signOut(); await client.invalidateQueries({ queryKey: ['netease', 'account'] }); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Sign-out failed.'); }
    finally { setBusy(false); }
  };
  const upload = async () => {
    setBusy(true); setMessage('Choose an audio file to upload to your NetEase cloud drive.');
    try { setMessage(await api.upload() ? 'Uploaded to your NetEase cloud drive.' : ''); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Upload failed.'); }
    finally { setBusy(false); }
  };
  return <>
    <h2 className={settingsUi.sectionHeader}>NetEase Cloud Music</h2>
    <section className={settingsUi.group}>
      <div className="space-y-3 px-4 py-4">
        {account.data?.signedIn ? <>
          <p>{account.data.profile?.nickname ?? 'Signed in'}{account.data.profile?.vip ? ' · VIP' : ''}</p>
          <div className="flex flex-wrap gap-2">
            <button className={settingsUi.primaryButton} disabled={busy} onClick={() => void upload()}>Upload audio file</button>
            <button className={settingsUi.secondaryButton} disabled={busy} onClick={() => void signOut()}>Sign out</button>
          </div>
        </> : url ? <>
          <QrCode value={url} />
          <button className={settingsUi.secondaryButton} onClick={() => { setUrl(''); setMessage(''); }}>Cancel</button>
        </> : <button className={settingsUi.primaryButton} disabled={busy || account.data?.available !== true} onClick={() => void start()}>Sign in with QR code</button>}
        {account.data?.available === false && <p className="type-caption text-secondary">Secure credential storage is unavailable on this computer.</p>}
        {message && <p role="status" className="type-caption text-secondary">{message}</p>}
      </div>
    </section>
  </>;
}
