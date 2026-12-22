import { create } from 'zustand';
import type { CountryChartItem } from '@/data/music/countryCharts';
import type { Track } from '@/data/music/types';

export type RadioStation =
  | { type: 'country'; id: string; title: string; artist: string; artwork: string | null; country: string; chart: CountryChartItem }
  | { type: 'song'; id: string; title: string; artist: string; artwork: string | null; track: Track }
  | { type: 'mix'; id: string; title: string; artist: string; artwork: string | null; playlistId: string };

const KEY = 'app.ciel.haze:radio-stations:v1';
export function recentStations(stations: RadioStation[], station: RadioStation): RadioStation[] {
  return [station, ...stations.filter((s) => s.id !== station.id)].slice(0, 12);
}

function read(): RadioStation[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter((s): s is RadioStation => s && typeof s.id === 'string' && typeof s.title === 'string' &&
      typeof s.artist === 'string' && ((s.type === 'song' && typeof s.track?.videoId === 'string' &&
      typeof s.track?.title === 'string' && Array.isArray(s.track?.artists)) ||
      (s.type === 'mix' && typeof s.playlistId === 'string') ||
      (s.type === 'country' && typeof s.country === 'string' && typeof s.chart?.id === 'string' &&
       typeof s.chart?.title === 'string' && typeof s.chart?.artist === 'string'))).slice(0, 12);
  } catch { return []; }
}

export const useRadioHistory = create<{
  stations: RadioStation[];
  record: (station: RadioStation) => void;
  forget: () => void;
}>((set, get) => ({
  stations: read(),
  forget: () => {
    try { localStorage.removeItem(KEY); } catch { /* Storage may be unavailable. */ }
    set({ stations: [] });
  },
  record: (station) => {
    const stations = recentStations(get().stations, station);
    try { localStorage.setItem(KEY, JSON.stringify(stations)); } catch { /* Storage may be unavailable. */ }
    set({ stations });
  },
}));

export function rememberSongStation(track: Track): void {
  useRadioHistory.getState().record({ type: 'song', id: `song:${track.videoId}`, title: track.title,
    artist: track.artists.map((a) => a.name).join(', '), artwork: track.thumbnail, track });
}
