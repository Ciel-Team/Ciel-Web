import { checkProfile, CUSTOMIZATION_FIELDS, CUSTOMIZATION_VERSION } from '@ciel/shared/customization';
import type { PrefValue } from '@ciel/shared/replay';
import { applyWebProfile } from '@/customization/profile';
import { setDownloadSettings } from '@/playback/download';
import { usePlayer } from '@/state/player';
import { useAppleSettings, isMotionQuality } from '@/data/apple/motionArt';
import { useSpotifySettings } from '@/data/spotify/canvas';
import { useHistorySettings } from '@/playback/historyReporting';

/** Decode the typed preferences in an Android Ciel backup. Unknown values are ignored. */
export function applyPortableSettings(settings: Record<string, PrefValue>): number {
  const raw: Record<string, unknown> = {};
  for (const field of CUSTOMIZATION_FIELDS) {
    const pref = settings[field.key];
    if (!pref || typeof pref !== 'object') continue;
    const value = pref.value;
    if (field.kind.type === 'bool' && pref.type === 'bool') {
      if (value === 'true' || value === 'false') raw[field.key] = value === 'true';
    } else if (['int', 'longMin', 'float'].includes(field.kind.type) && typeof value === 'string' && value.trim()) {
      const number = Number(value);
      if (Number.isFinite(number)) raw[field.key] = number;
    } else if ((field.kind.type === 'choice' || field.kind.type === 'text') && pref.type === 'string' && typeof value === 'string') {
      raw[field.key] = value;
    } else if (field.kind.type === 'choiceList') {
      if (pref.type === 'stringSet' && Array.isArray(pref.values)) raw[field.key] = pref.values;
      else if (pref.type === 'string' && typeof value === 'string') {
        try {
          const parsed: unknown = JSON.parse(value);
          raw[field.key] = Array.isArray(parsed) ? parsed : value.split(',').map((s) => s.trim());
        } catch {
          raw[field.key] = value.split(',').map((s) => s.trim());
        }
      }
    }
  }
  const profile = checkProfile({ version: CUSTOMIZATION_VERSION, values: raw }).profile;
  let count = applyWebProfile(profile);
  const quality = settings.audio_quality_download;
  if (quality?.type === 'string' && ['STANDARD', 'HIGH', 'LOSSLESS'].includes(quality.value ?? '')) {
    setDownloadSettings({ quality: quality.value === 'HIGH' ? 'high' : quality.value === 'LOSSLESS' ? 'lossless' : 'auto' });
    count++;
  }
  const desktop = settings['desktop.config'];
  if (desktop?.type === 'string' && typeof desktop.value === 'string') {
    try {
      const config = JSON.parse(desktop.value) as Record<string, Record<string, unknown> | undefined>;
      const player = config?.player;
      if (player && typeof player === 'object') {
        const state = usePlayer.getState();
        if (typeof player.autoplay === 'boolean') { state.setAutoplay(player.autoplay); count++; }
        if (typeof player.preferMusicOnly === 'boolean') { state.setPreferMusicOnly(player.preferMusicOnly); count++; }
        if (typeof player.showNerdStats === 'boolean') { state.setShowNerdStats(player.showNerdStats); count++; }
        if (typeof player.crossfadeSec === 'number' && player.crossfadeSec >= 0 && player.crossfadeSec <= 12) {
          state.setCrossfade(player.crossfadeSec); count++;
        }
        if (typeof player.shuffle === 'boolean' && state.shuffle !== player.shuffle) { state.toggleShuffle(); count++; }
        if (player.repeat === 'off' || player.repeat === 'one' || player.repeat === 'all') {
          for (let i = 0; i < 3 && usePlayer.getState().repeat !== player.repeat; i++) state.cycleRepeat();
          count++;
        }
      }
      const apple = config?.apple;
      if (apple && typeof apple === 'object') {
        const patch = {
          ...(typeof apple.artistArt === 'boolean' && { artistArt: apple.artistArt }),
          ...(typeof apple.motion === 'boolean' && { motion: apple.motion }),
          ...(isMotionQuality(apple.motionQuality) && { motionQuality: apple.motionQuality }),
        };
        useAppleSettings.getState().hydrate(patch);
        count += Object.keys(patch).length;
      }
      if (typeof config?.spotify?.canvas === 'boolean') {
        useSpotifySettings.getState().setCanvas(config.spotify.canvas); count++;
      }
      if (typeof config?.history?.share === 'boolean') {
        useHistorySettings.getState().setShare(config.history.share); count++;
      }
    } catch { /* Ignore an invalid desktop configuration. */ }
  }
  return count;
}
