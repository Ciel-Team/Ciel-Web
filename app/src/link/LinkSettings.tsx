import { useEffect, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { settingsUi } from '@/pages/settingsStyles';
import { Toggle } from '@/pages/IntegrationSettings';
import { exportLibrary, linkApi, mergeLibrary, wireSong, type LinkSnapshot } from './renderer';
import { useGuestLibrary } from '@/data/music/guestLibrary';
import { setSyncDownloads, syncDownloadsEnabled } from '@/playback/downloadIndex';
import { Select } from '@/components/Select';
import { playRemoteSong } from './handoff';
import { usePlayer } from '@/state/player';
import type { Track } from '@/data/music/types';

type RemoteState = { playing?: boolean; song?: { title?: string; artists?: { name?: string }[] }; position?: number;
  duration?: number; shuffle?: boolean; repeat?: number; volume?: number };

/** Link is available in the desktop app on the local network. */
export function LinkSettings() {
  const [snapshot, setSnapshot] = useState<LinkSnapshot | null>(null);
  const [host, setHost] = useState('');
  const [port, setPort] = useState('47802');
  const [code, setCode] = useState('');
  const [selected, setSelected] = useState('');
  const [remote, setRemote] = useState<RemoteState | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [syncFiles, setSyncFiles] = useState(syncDownloadsEnabled);
  const liked = useGuestLibrary((s) => s.tracks);
  const api = linkApi;
  useEffect(() => {
    if (!api) return;
    let alive = true;
    const refresh = () => void api.snapshot().then((s) => { if (alive) setSnapshot(s); }).catch(() => undefined);
    refresh();
    const timer = window.setInterval(refresh, 2000);
    return () => { alive = false; clearInterval(timer); void api.stopDiscovery().catch(() => undefined); };
  }, [api]);
  useEffect(() => {
    if (!api || !selected) { setRemote(null); return; }
    let alive = true;
    const refresh = () => void api.call(selected, 'GET', '/now').then((v) => { if (alive) setRemote(v as RemoteState); },
      () => { if (alive) setRemote(null); });
    refresh();
    const timer = window.setInterval(refresh, 2000);
    return () => { alive = false; clearInterval(timer); };
  }, [api, selected]);
  if (!api) return null;
  const run = async (action: () => Promise<void>) => {
    setBusy(true); setMessage('');
    try { await action(); } catch (e) { setMessage(e instanceof Error ? e.message : 'Link request failed.'); }
    finally { setBusy(false); }
  };
  const control = (action: string, value?: number | boolean, position?: number) => void run(async () => {
    await api.call(selected, 'POST', '/control', { action, value, position });
    setRemote(await api.call(selected, 'GET', '/now') as RemoteState);
  });
  return (
    <>
      <h2 className={settingsUi.sectionHeader}>Ciel Connect</h2>
      <section className={settingsUi.group}>
        <div className="space-y-3 px-4 py-4">
          <p className="type-body text-secondary">Pair with Ciel on your local network to control playback and optionally sync your library. Paired phones reconnect automatically while Ciel is running.</p>
          {snapshot?.pairing ? (
            <div className="space-y-2">
              <p>On the other device, enter <strong className="select-all text-xl tracking-widest">{snapshot.pairing.code}</strong></p>
              <p className="select-all type-caption text-secondary">{snapshot.pairing.host ?? 'No local address'}:{snapshot.pairing.port}</p>
              <button className={settingsUi.secondaryButton} onClick={() => void run(async () => setSnapshot(await api.close()))}>Close pairing</button>
            </div>
          ) : <button className={settingsUi.primaryButton} disabled={busy} onClick={() => void run(async () => setSnapshot(await api.open()))}>Show pairing code</button>}
          <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              setSnapshot(await api.pair(host.trim(), Number(port), code.trim())); setCode(''); setMessage('Devices paired.');
            });
          }}>
            <label className="w-full type-callout text-secondary">Pair with another device</label>
            {!!snapshot?.nearby.length && <Select label="Nearby devices" value="" options={[
              { value: '', label: 'Nearby devices' }, ...snapshot.nearby.map((d) => ({ value: d.id, label: d.name })),
            ]} onChange={(id) => {
              const device = snapshot.nearby.find((d) => d.id === id);
              if (device) { setHost(device.host); setPort(String(device.port)); }
            }} />}
            <input aria-label="Local IP address" placeholder="Local IP address" className={settingsUi.inputWide} value={host} onChange={(e) => setHost(e.target.value)} required />
            <input aria-label="Port" placeholder="Port" className={`${settingsUi.input} w-20`} value={port} onChange={(e) => setPort(e.target.value)} required />
            <input aria-label="Pairing code" placeholder="6-digit code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} className={settingsUi.input} value={code} onChange={(e) => setCode(e.target.value)} required />
            <button className={settingsUi.primaryButton} disabled={busy}>Pair</button>
          </form>
        </div>
        <Toggle label="Internet relay" detail="Allow paired devices to connect through link.ciel.party when the local network is unavailable. Enable it on both devices."
          checked={snapshot?.relay ?? false} onChange={(v) => void run(async () => setSnapshot(await api.relay(v)))} />
        <Toggle label="Share library" detail="Allow paired devices to read and add to local favorites and playlists." checked={snapshot?.sharing ?? false}
          onChange={(v) => void run(async () => setSnapshot(await api.sharing(v)))} />
        <Toggle label="Receive audio files" detail="Allow paired Android devices to send audio over your local network. Choose where to save each file."
          checked={snapshot?.fileSharing ?? false} onChange={(v) => void run(async () => setSnapshot(await api.fileSharing(v)))} />
        {navigator.platform.startsWith('Win') && <button className={settingsUi.integrationPlain} onClick={() => void run(async () => {
          if (!await api.bluetooth()) throw new Error('Bluetooth file transfer is unavailable.');
        })}>Open Windows Bluetooth file transfer</button>}
        <button className={settingsUi.integrationPlain} onClick={() => void run(async () => setSnapshot(await api.importAudio()))}>
          Import audio files
        </button>
        {!!snapshot?.audio.length && <div className="space-y-2 px-4 py-3">
          <h3 className="type-body-emphasized">Received audio</h3>
          {snapshot.audio.map((file) => <div key={file.id} className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate type-body">{file.name}</span>
            <button className={settingsUi.secondaryButton} onClick={() => {
              const ext = file.name.split('.').pop()?.toLowerCase();
              const track: Track = { videoId: `src:@local::${file.id}.${ext}`, title: file.name.replace(/\.[^.]+$/, ''),
                artists: [{ name: 'Local audio', id: null }], album: null, durationSec: null, explicit: false,
                thumbnail: null, index: null, plays: null };
              usePlayer.getState().playTracks([track], 0, { title: 'Received audio', type: 'other' });
            }}>Play</button>
            <button className={settingsUi.secondaryButton} onClick={() => void run(async () => setSnapshot(await api.forgetAudio(file.id)))}>Remove</button>
          </div>)}
          <p className="type-caption text-secondary">Removing an entry keeps the saved file on your computer.</p>
        </div>}
        <Toggle label="Download synced songs" detail="Fetch missing songs from your own sources when a paired device shares its downloads."
          checked={syncFiles} onChange={(v) => { setSyncDownloads(v); setSyncFiles(v); }} />
        {snapshot?.devices.map((device) => (
          <div key={device.id} className="space-y-2 border-t border-white/10 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <button className="text-left font-medium" onClick={() => setSelected(selected === device.id ? '' : device.id)}>
                {device.name} <span className="type-caption font-normal text-secondary">{device.connected ? 'Connected' : 'Paired'}</span>
              </button>
              <button className={settingsUi.secondaryButton} disabled={busy} onClick={() => void run(async () => {
                setSnapshot(await api.forget(device.id)); if (selected === device.id) setSelected('');
              })}>Forget</button>
            </div>
            {selected === device.id && <>
              <p className="type-caption text-secondary">{remote?.song?.title ?? 'Device unavailable or nothing playing'}</p>
              <div className="flex gap-2">
                <button className={settingsUi.secondaryButton} disabled={busy || !remote?.song} onClick={() => void run(async () => {
                  if (!remote?.song) return;
                  await playRemoteSong(remote.song, remote.position ?? 0);
                  if (remote.playing) await api.call(selected, 'POST', '/control', { action: 'pause' }).catch(() => undefined);
                  setMessage('Playing on this device.');
                })}>Play here</button>
                <button aria-label="Previous" className={settingsUi.secondaryButton} disabled={busy || !remote} onClick={() => control('previous')}><SkipBack size={16} /></button>
                <button aria-label="Toggle playback" className={settingsUi.secondaryButton} disabled={busy || !remote} onClick={() => control('toggle')}>{remote?.playing ? <Pause size={16} /> : <Play size={16} />}</button>
                <button aria-label="Next" className={settingsUi.secondaryButton} disabled={busy || !remote} onClick={() => control('next')}><SkipForward size={16} /></button>
                <button className={settingsUi.secondaryButton} disabled={busy || !snapshot.sharing} onClick={() => void run(async () => {
                  const incoming = await api.call(device.id, 'GET', '/library.json');
                  mergeLibrary(incoming);
                  await api.call(device.id, 'POST', '/library', await exportLibrary());
                  setMessage('Libraries merged.');
                })}>Sync library</button>
              </div>
              {remote && <div className="flex flex-wrap gap-2">
                <button className={settingsUi.secondaryButton} disabled={busy} onClick={() => control('seek', undefined, Math.max(0, (remote.position ?? 0) - 10000))}>−10s</button>
                <button className={settingsUi.secondaryButton} disabled={busy} onClick={() => control('seek', undefined, Math.min(remote.duration || Infinity, (remote.position ?? 0) + 10000))}>+10s</button>
                <button className={settingsUi.secondaryButton} disabled={busy} onClick={() => control('shuffle', !remote.shuffle)}>{remote.shuffle ? 'Shuffle on' : 'Shuffle off'}</button>
                <button className={settingsUi.secondaryButton} disabled={busy} onClick={() => control('repeat', remote.repeat ? 0 : 1)}>{remote.repeat ? 'Repeat on' : 'Repeat off'}</button>
                <button className={settingsUi.secondaryButton} disabled={busy} onClick={() => control('volume', Math.max(0, (remote.volume ?? 1) - 0.1))}>Volume −</button>
                <button className={settingsUi.secondaryButton} disabled={busy} onClick={() => control('volume', Math.min(1, (remote.volume ?? 1) + 0.1))}>Volume +</button>
                <button className={settingsUi.secondaryButton} disabled={busy || !liked.length} onClick={() => void run(async () => {
                  await api.call(device.id, 'POST', '/play', { songs: liked.map(wireSong), index: 0 });
                  setRemote(await api.call(device.id, 'GET', '/now') as RemoteState);
                })}>Play local favorites</button>
              </div>}
            </>}
          </div>
        ))}
        {message && <p role="status" className="px-4 pb-3 type-caption text-secondary">{message}</p>}
      </section>
    </>
  );
}
