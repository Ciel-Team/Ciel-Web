// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AppearanceControls } from './AppearanceControls';

describe('appearance controls', () => {
  it('exposes the accent picker and live background switch together', () => {
    const html = renderToStaticMarkup(<AppearanceControls accent="blue" setAccent={() => {}} motion={false} setMotion={() => {}} />);
    expect(html).toContain('Accent color');
    expect(html).toContain('Live background');
    expect(html).toContain('Blue');
    expect(html).toContain('type="radio"');
    expect(html).toContain('type="checkbox"');
  });
});
