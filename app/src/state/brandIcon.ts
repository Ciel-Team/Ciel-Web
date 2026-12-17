import { create } from 'zustand';
import { brandIconUrl, parseBrandIcon, type BrandIcon } from '@ciel/shared/brand-icons';

const KEY = 'app.ciel.haze:brand-icon:v1';
function read(): BrandIcon {
  try { return parseBrandIcon(localStorage.getItem(KEY)); } catch { return parseBrandIcon(null); }
}

function updateFavicon(icon: BrandIcon) {
  if (typeof document === 'undefined') return;
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (link) link.href = brandIconUrl(icon);
}

const initial = read();
updateFavicon(initial);

export const useBrandIcon = create<{
  icon: BrandIcon;
  setIcon: (icon: BrandIcon) => void;
}>((set) => ({
  icon: initial,
  setIcon: (icon) => {
    const next = parseBrandIcon(icon);
    try { localStorage.setItem(KEY, next); } catch { /* Storage may be unavailable. */ }
    updateFavicon(next);
    set({ icon: next });
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== KEY) return;
    const icon = parseBrandIcon(event.newValue);
    updateFavicon(icon);
    useBrandIcon.setState({ icon });
  });
}
