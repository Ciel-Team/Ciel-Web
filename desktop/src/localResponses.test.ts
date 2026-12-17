import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileRangeStream } from './fileRangeStream';
import { serveRendererFile } from './rendererFile';
import { serveVideo } from './mediaResponse';

const dirs: string[] = [];
async function fixture(name: string, data: string) {
  const dir = await mkdtemp(join(tmpdir(), 'ciel-test-'));
  dirs.push(dir);
  const path = join(dir, name);
  await writeFile(path, data);
  return path;
}
afterEach(async () => { await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true }))); });

describe('local responses', () => {
  it('reads inclusive ranges and closes on cancellation', async () => {
    const path = await fixture('test.mp4', '0123456789');
    expect(await new Response(fileRangeStream(path, 2, 5)).text()).toBe('2345');
    const reader = fileRangeStream(path).getReader();
    await reader.read();
    await reader.cancel();
  });
  it('serves valid video ranges and rejects invalid ones', async () => {
    const path = await fixture('test.mp4', '0123456789');
    const response = serveVideo(path, new Request('https://ciel.test/', { headers: { range: 'bytes=3-6' } }));
    expect(response.status).toBe(206);
    expect(await response.text()).toBe('3456');
    expect(serveVideo(path, new Request('https://ciel.test/', { headers: { range: 'bytes=20-' } })).status).toBe(416);
  });
  it('serves renderer assets without a network stream', async () => {
    const path = await fixture('app.js', 'hello');
    const response = await serveRendererFile(path, new Request('https://ciel.test/'));
    expect(response.headers.get('content-type')).toContain('javascript');
    expect(await response.text()).toBe('hello');
    expect((await serveRendererFile(path, new Request('https://ciel.test/', { method: 'HEAD' }))).body).toBeNull();
  });
});
