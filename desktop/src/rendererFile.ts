import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wasm': 'application/wasm',
};

/** Read packaged renderer files directly, including files inside Electron's asar. */
export async function serveRendererFile(path: string, request: Request): Promise<Response> {
  try {
    const data = await readFile(path);
    return new Response(request.method === 'HEAD' ? null : new Uint8Array(data), {
      headers: { 'Content-Type': types[extname(path).toLowerCase()] ?? 'application/octet-stream',
        'Content-Length': String(data.byteLength) },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
