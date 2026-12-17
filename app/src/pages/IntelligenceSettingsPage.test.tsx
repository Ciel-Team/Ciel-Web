// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import IntelligenceSettingsPage from './IntelligenceSettingsPage';

describe('Ciel Intelligence settings', () => {
  it('opens the working Playlist Studio route', () => {
    const html = renderToStaticMarkup(<MemoryRouter><IntelligenceSettingsPage /></MemoryRouter>);
    expect(html).toContain('Playlist Studio');
    expect(html).toContain('href="/studio"');
  });
});
