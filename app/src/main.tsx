import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { queryClient } from '@/lib/queryClient';
import { desktop } from '@/desktop';
import { routes } from '@/routes';
import '@/styles/global.css';
import '@/state/cielPalette';
import '@/styles/cielPalette.css';
import '@/styles/cielInterface.css';

// Keep keyboard focus visible while leaving pointer interactions free of focus rings.
document.documentElement.dataset.inputMode = 'keyboard';
window.addEventListener('pointerdown', () => { document.documentElement.dataset.inputMode = 'pointer'; }, true);
window.addEventListener('keydown', (event) => {
  if (['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape'].includes(event.key)) {
    document.documentElement.dataset.inputMode = 'keyboard';
  }
}, true);

const router = createBrowserRouter(routes);
if (desktop?.onOpenLink) desktop.onOpenLink((route) => { void router.navigate(route); });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
