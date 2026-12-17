import { statSync } from 'node:fs';
import { fileRangeStream } from './fileRangeStream';

/** Serve a local video with single-range responses for Chromium's media player. */
export function serveVideo(file: string, request: Request): Response {
  let size: number;
  try { size = statSync(file).size; } catch { return new Response(null, { status: 404 }); }
  const headers = new Headers({
    'Content-Type': 'video/mp4',
    'Accept-Ranges': 'bytes',
  });
  const range = request.headers.get('range');
  let start = 0;
  let end = size - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    const invalid = () => {
      headers.set('Content-Range', `bytes */${size}`);
      return new Response(null, { status: 416, headers });
    };
    if (!match || (!match[1] && !match[2]) || size === 0) return invalid();
    if (!match[1]) {
      const suffix = Number(match[2]);
      if (!Number.isSafeInteger(suffix) || suffix <= 0) return invalid();
      start = Math.max(0, size - suffix);
    } else {
      start = Number(match[1]);
      if (match[2]) end = Math.min(Number(match[2]), end);
    }
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) return invalid();
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  }
  headers.set('Content-Length', String(Math.max(0, end - start + 1)));
  const body = request.method === 'HEAD' || size === 0
    ? null : fileRangeStream(file, start, end);
  return new Response(body, { status: range ? 206 : 200, headers });
}
