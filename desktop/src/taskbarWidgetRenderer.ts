export {};
type WidgetState = { title: string | null; artist: string | null; playing: boolean; hasTrack: boolean; hasNext: boolean };
declare global {
  interface Window {
    cielTaskbar: {
      action(action: 'previous' | 'togglePlay' | 'next' | 'openMain'): void;
      onState(callback: (state: WidgetState) => void): () => void;
    };
  }
}

const element = (id: string) => document.getElementById(id)!;
const button = (id: string) => element(id) as HTMLButtonElement;
button('open').onclick = button('track').onclick = () => window.cielTaskbar.action('openMain');
button('previous').onclick = () => window.cielTaskbar.action('previous');
button('play').onclick = () => window.cielTaskbar.action('togglePlay');
button('next').onclick = () => window.cielTaskbar.action('next');
window.cielTaskbar.onState((state) => {
  element('title').textContent = state.title || 'Nothing playing';
  element('artist').textContent = state.artist || 'Ciel';
  button('track').title = [state.title, state.artist].filter(Boolean).join(' — ') || 'Open Ciel';
  button('previous').disabled = button('play').disabled = !state.hasTrack;
  button('next').disabled = !state.hasNext;
  const label = state.playing ? 'Pause' : 'Play';
  button('play').title = label;
  button('play').setAttribute('aria-label', label);
  element('play-glyph').setAttribute('d', state.playing ? 'M7 5h4v14H7zM14 5h4v14h-4z' : 'M8 5v14l11-7z');
});
