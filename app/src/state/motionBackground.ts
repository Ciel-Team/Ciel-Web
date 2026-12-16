const KEY = 'ciel:motion-background';

export function readMotionBackground(): boolean {
  try {
    return localStorage.getItem(KEY) === 'true';
  } catch {
    return false;
  }
}

export function writeMotionBackground(enabled: boolean): void {
  try {
    localStorage.setItem(KEY, String(enabled));
  } catch {
    // The current session can still use the setting when storage is unavailable.
  }
}
