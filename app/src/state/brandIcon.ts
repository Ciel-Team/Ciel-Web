import { create } from 'zustand';
import { parseBrandIcon, type BrandIcon } from '@ciel/shared/brand-icons';

const KEY = 'app.ciel.haze:brand-icon:v1';
function read(): BrandIcon {
  try { return parseBrandIcon(localStorage.getItem(KEY)); } catch { return parseBrandIcon(null); }
}

const initial = read();

export const useBrandIcon = create<{
  icon: BrandIcon;
  setIcon: (icon: BrandIcon) => void;
}>((set) => ({
  icon: initial,
  setIcon: (icon) => {
    const next = parseBrandIcon(icon);
    try { localStorage.setItem(KEY, next); } catch { /* Storage may be unavailable. */ }
    set({ icon: next });
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== KEY) return;
    const icon = parseBrandIcon(event.newValue);
    useBrandIcon.setState({ icon });
  });
}
