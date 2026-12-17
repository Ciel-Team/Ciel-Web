import { open, type FileHandle } from 'node:fs/promises';

/** Stream a file range without converting a Node stream to a Web stream.
 * Chromium routinely cancels media requests while seeking or replacing artwork.
 */
export function fileRangeStream(path: string, start = 0, end = Infinity): ReadableStream<Uint8Array> {
  let handle: FileHandle | null = null;
  let opening: Promise<FileHandle> | null = null;
  let closing: Promise<void> | null = null;
  let position = start;
  let cancelled = false;
  function close(): Promise<void> {
    if (!closing) closing = (async () => {
      const file = handle ?? await opening?.catch(() => null);
      if (file) await file.close().catch(() => {});
      handle = null;
    })();
    return closing;
  }
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        if (cancelled) return;
        opening ??= open(path, 'r');
        handle = await opening;
        if (cancelled) { await close(); return; }
        if (position > end) { await close(); controller.close(); return; }
        const buffer = new Uint8Array(Math.min(64 * 1024, end - position + 1));
        const { bytesRead } = await handle.read(buffer, 0, buffer.length, position);
        if (cancelled) { await close(); return; }
        if (!bytesRead) { await close(); controller.close(); return; }
        position += bytesRead;
        controller.enqueue(buffer.subarray(0, bytesRead));
      } catch (error) {
        await close();
        if (!cancelled) controller.error(error);
      }
    },
    async cancel() { cancelled = true; await close(); },
  });
}
