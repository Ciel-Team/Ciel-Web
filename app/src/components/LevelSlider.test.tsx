import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LevelSlider } from './LevelSlider';

describe('volume-style level slider', () => {
  it('exposes a native range and fills the track from the start', () => {
    const html = renderToStaticMarkup(<LevelSlider min={0} max={1} step={0.01} value={0.25}
      label="Reverb mix" valueText="25%" onChange={() => {}} />);
    expect(html).toContain('type="range"');
    expect(html).toContain('aria-label="Reverb mix"');
    expect(html).toContain('aria-valuetext="25%"');
    expect(html).toContain('left:0%;width:25%');
  });

  it('fills from the midpoint for bipolar controls', () => {
    const html = renderToStaticMarkup(<LevelSlider min={-1} max={1} step={0.01} value={-0.5}
      label="Stereo balance" centered disabled onChange={() => {}} />);
    expect(html).toContain('left:25%;width:25%');
    expect(html).toContain('disabled=""');
  });
});
