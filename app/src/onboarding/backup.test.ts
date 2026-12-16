// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';
import { useDownloadSettings } from '@/playback/download';
import { applyPortableSettings } from './backup';

describe('portable settings', () => {
  it('applies supported typed Android preferences to live stores', () => {
    applyPortableSettings({
      theme_mode: { type: 'string', value: 'LIGHT' },
      autoplay: { type: 'bool', value: 'false' },
      crossfade_seconds: { type: 'int', value: '6' },
      audio_quality_download: { type: 'string', value: 'HIGH' },
      prefer_music_only: { type: 'bool', value: 'true' },
      unknown: { type: 'string', value: 'ignored' },
    });
    expect(useUi.getState().theme).toBe('light');
    expect(usePlayer.getState().autoplay).toBe(false);
    expect(usePlayer.getState().crossfadeSec).toBe(6);
    expect(usePlayer.getState().preferMusicOnly).toBe(true);
    expect(useDownloadSettings.getState().quality).toBe('high');
  });

  it('ignores invalid and unsupported values', () => {
    const previous = usePlayer.getState().autoplay;
    applyPortableSettings({ autoplay: { type: 'string', value: 'false' }, theme_mode: { type: 'string', value: 'INVALID' } });
    expect(usePlayer.getState().autoplay).toBe(previous);
  });
});
