import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { serveVideo } from './mediaResponse';

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'ciel-media-'));
  dirs.push(dir);
  const file = join(dir, 'test.mp4');
  writeFileSync(file, '0123456789');
  return file;
}
describe('video responses', () => {
  it('serves byte ranges and suffixes', async () => {
    const file = fixture();
    const response = serveVideo(file, new Request('app://ciel/test.mp4', { headers: { range: 'bytes=2-5' } }));
    expect(response.status).toBe(206);
    expect(response.headers.get('content-range')).toBe('bytes 2-5/10');
    expect(await response.text()).toBe('2345');
    const suffix = serveVideo(file, new Request('app://ciel/test.mp4', { headers: { range: 'bytes=-3' } }));
    expect(await suffix.text()).toBe('789');
  });
  it('rejects invalid ranges and supports HEAD', async () => {
    const file = fixture();
    expect(serveVideo(file, new Request('app://ciel/test.mp4', { headers: { range: 'bytes=12-' } })).status).toBe(416);
    const head = serveVideo(file, new Request('app://ciel/test.mp4', { method: 'HEAD' }));
    expect(head.headers.get('content-length')).toBe('10');
    expect(await head.text()).toBe('');
  });
});
