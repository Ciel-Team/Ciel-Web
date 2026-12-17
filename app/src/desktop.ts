import { useMutation, useQuery } from '@tanstack/react-query';
import type { Track } from '@/data/music/types';
import type { QueueSource } from '@/playback/queue/timeline';
import { queryClient } from '@/lib/queryClient';
import type { ReplaySnapshot, StoredBucket, ReplayImportResult } from '@ciel/shared/replay';

/**
 * The desktop app's own API (web/desktop/src/preload.ts), present only when
 * the site runs there. The bridge itself goes through window messages, as
 * with the extension; this is just the app's window behaviour.
 */
export interface ExclusiveAudioState {
  active: boolean; paused: boolean; ended: boolean; deviceLost: boolean; clockFlowing?: boolean;
  deviceId: string; deviceName: string; currentTimeSec: number; durationSec: number;
  sourceSampleRateHz: number; sourceBitDepth: number; sourceChannels: number;
  outputSampleRateHz: number; outputBitDepth: number; outputContainerBits: number;
  bufferFrames: number; latencyMs: number; error: string;
}
export interface ExclusiveCapabilities {
  platform: string; osName: string; backend: 'wasapi' | 'none'; backendLabel: string;
  decoderLabel: string; supported: boolean; reason?: string;
}
export interface ExclusiveStartResult {
  ok: boolean; error: string; fallbackReason?: string; state: ExclusiveAudioState;
}

export interface DesktopSettings {
  /** Closing the window keeps Ciel running in the system tray (the menu bar on macOS). */
  closeToTray: boolean;
}

export interface SavedPlayback {
  accountId: string | null;
  track: Track;
  positionSec: number;
  durationSec: number;
  source: QueueSource | null;
  savedAt: number;
}

interface WindowControls {
  minimize(): void;
  maximize(): void;
  close(): void;
}

interface DesktopWindow {
  state(): Promise<{ maximized: boolean; fullscreen: boolean }>;
  setFullScreen(on: boolean): Promise<boolean>;
  onStateChange?(callback: (state: { maximized: boolean; fullscreen: boolean }) => void): () => void;
}

export type ThumbarAction = 'toggleShuffle' | 'previous' | 'togglePlay' | 'next' | 'cycleRepeat';

export interface ThumbarState {
  hasTrack: boolean;
  playing: boolean;
  hasNext: boolean;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
}

interface DesktopApi {
  platform: string;
  jiosaavn?: {
    search(query: string): Promise<import('@/netease/types').NeteaseSong[]>;
    stream(id: string): Promise<{ url: string; kbps: number | null } | null>;
  };
  netease?: {
    account(): Promise<{ signedIn: boolean; available: boolean; profile: { nickname: string; vip: boolean } | null }>;
    start(): Promise<string>;
    poll(): Promise<'waiting' | 'scanned' | 'expired' | 'signed-in'>;
    cancel(): Promise<void>;
    signOut(): Promise<void>;
    daily(): Promise<import('@/netease/types').NeteaseSong[]>;
    upload(): Promise<boolean>;
    scrobble(id: string, seconds: number): Promise<void>;
    search(query: string): Promise<import('@/netease/types').NeteaseSong[]>;
    stream(id: string): Promise<import('@/netease/types').NeteaseStream | null>;
  };
  settings: {
    get(): Promise<DesktopSettings>;
    set(change: Partial<DesktopSettings>): Promise<DesktopSettings>;
  };
  paths?: {
    root(): Promise<string>;
  };
  downloads?: {
    /** Saves into Music/Ciel/downloads; the full path, or null when refused. */
    save(name: string, extension: string, bytes: Uint8Array): Promise<string | null>;
    /** Shows a saved file in the file manager (the folder, given null). */
    reveal(path: string | null): Promise<boolean>;
    existing(paths: string[]): Promise<boolean[]>;
  };
  config?: {
    get(): Promise<Record<string, unknown>>;
    set(patch: Record<string, unknown>): Promise<Record<string, unknown>>;
  };
  playback?: {
    get(): Promise<SavedPlayback | null>;
    set(state: SavedPlayback): Promise<SavedPlayback | null>;
    saveNow(state: SavedPlayback): void;
    updateThumbar?(state: ThumbarState): void;
    onThumbarAction?(callback: (action: ThumbarAction) => void): () => void;
  };
  replay?: {
    get(): Promise<ReplaySnapshot>;
    save(buckets: StoredBucket[]): Promise<ReplaySnapshot>;
    saveNow(buckets: StoredBucket[]): void;
    exportBackup(): Promise<{ canceled: boolean; path?: string }>;
    importBackup(): Promise<ReplayImportResult>;
  };
  drive?: {
    status(): Promise<{ connected: boolean }>;
    signIn(): Promise<{ connected: boolean }>;
    signOut(): Promise<void>;
    sync(): Promise<{ devices: number; downloaded: number; uploaded: number; months: number }>;
  };
  exclusiveAudio?: {
    capabilities(): Promise<ExclusiveCapabilities | null>;
    state(): Promise<ExclusiveAudioState | null>;
    start(options: { url: string; startSec: number; paused: boolean }): Promise<ExclusiveStartResult | null>;
    pause(): Promise<void>; resume(): Promise<void>; seek(sec: number): Promise<void>; stop(): Promise<void>;
    onStateChange(callback: (state: ExclusiveAudioState) => void): () => void;
  };
  windowControls?: WindowControls;
  window?: DesktopWindow;
  /** Software updates from the app's GitHub releases (desktop/src/updates.ts). */
  updates?: {
    snapshot(): Promise<UpdateSnapshot | null>;
    setChannel(channel: 'stable' | 'nightly'): Promise<UpdateSnapshot | null>;
    check(): Promise<UpdateSnapshot | null>;
    download(): Promise<void>;
    cancel(): Promise<void>;
    install(): Promise<boolean>;
    openRelease(): Promise<void>;
    onChange(callback: (snapshot: UpdateSnapshot) => void): () => void;
  };

}

/** A release of the configured repository newer than this app (desktop/src/updateRelease.ts). */
export interface AvailableUpdate {
  version: string;
  id?: string;
  releaseUrl: string;
  notes: string | null;
  asset: { name: string; url: string; size: number | null; sha256: string | null } | null;
}

export type UpdateDownload =
  | { state: 'idle' }
  | { state: 'downloading'; fraction: number | null }
  | { state: 'ready' }
  | { state: 'failed'; message: string };

/** Where software updates stand (desktop/src/updates.ts). */
export interface UpdateSnapshot {
  currentVersion: string;
  channel?: 'stable' | 'nightly';
  available: AvailableUpdate | null;
  download: UpdateDownload;
  /** How Install works here: nsis (Windows), dmg (macOS), appimage or deb (Linux). */
  installKind: 'nsis' | 'dmg' | 'appimage' | 'deb';
}

export const desktop: DesktopApi | null =
  typeof window !== 'undefined' ? ((window as { cielDesktop?: DesktopApi }).cielDesktop ?? null) : null;

const settingsKey = ['desktop', 'settings'] as const;

export function useDesktopSettings() {
  return useQuery({ queryKey: settingsKey, queryFn: () => desktop!.settings.get(), enabled: !!desktop, staleTime: Infinity });
}

export function useSetDesktopSettings() {
  return useMutation({
    mutationFn: (change: Partial<DesktopSettings>) => desktop!.settings.set(change),
    onMutate: (change) => {
      const before = queryClient.getQueryData<DesktopSettings>(settingsKey);
      if (before) queryClient.setQueryData(settingsKey, { ...before, ...change });
      return before;
    },
    onSuccess: (settings) => queryClient.setQueryData(settingsKey, settings),
    onError: (_error, _change, before) => before && queryClient.setQueryData(settingsKey, before),
  });
}

/** Native output is available only when the Windows addon loaded successfully. */
export function useExclusiveCapabilities() {
  return useQuery({
    queryKey: ['desktop', 'exclusiveCapabilities'],
    queryFn: () => desktop!.exclusiveAudio!.capabilities(),
    enabled: desktop?.platform === 'win32' && Boolean(desktop.exclusiveAudio),
    staleTime: Infinity,
  });
}
