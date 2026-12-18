import type { WebContents } from 'electron';

function isAbortedLoad(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { code, errno } = error as { code?: unknown; errno?: unknown };
  return code === 'ERR_ABORTED' || errno === -3;
}

/** A superseded loadURL rejects even when the new main-frame navigation succeeds. */
export function waitForReplacementNavigation(
  contents: Pick<WebContents, 'on' | 'removeListener' | 'isDestroyed' | 'isLoadingMainFrame' | 'getURL'>,
  isAllowed: (url: string) => boolean,
  timeoutMs = 15000,
): Promise<boolean> {
  if (contents.isDestroyed()) return Promise.resolve(false);
  return new Promise((resolve) => {
    const finish = (success: boolean) => {
      clearTimeout(timer);
      contents.removeListener('did-finish-load', loaded);
      contents.removeListener('did-fail-load', failed);
      contents.removeListener('destroyed', destroyed);
      contents.removeListener('render-process-gone', destroyed);
      resolve(success);
    };
    const loaded = () => finish(isAllowed(contents.getURL()));
    const failed = (_event: Electron.Event, code: number, _description: string, _url: string, mainFrame: boolean) => {
      if (mainFrame && code !== -3) finish(false);
    };
    const destroyed = () => finish(false);
    const timer = setTimeout(() => finish(false), timeoutMs);
    contents.on('did-finish-load', loaded);
    contents.on('did-fail-load', failed);
    contents.on('destroyed', destroyed);
    contents.on('render-process-gone', destroyed);
    // The replacement may have finished before the rejection was handled.
    if (!contents.isLoadingMainFrame() && isAllowed(contents.getURL())) finish(true);
  });
}

/** Retry a failed initial renderer load until the user declines or the window closes. */
export async function loadWithRecovery(
  load: () => Promise<unknown>, recover: (error: unknown) => Promise<boolean>, closed: () => boolean,
  replacement?: () => Promise<boolean>,
): Promise<boolean> {
  while (!closed()) {
    try { await load(); return true; }
    catch (error) {
      if (closed()) return false;
      if (isAbortedLoad(error) && replacement && await replacement()) return true;
      if (closed() || !(await recover(error))) return false;
    }
  }
  return false;
}
