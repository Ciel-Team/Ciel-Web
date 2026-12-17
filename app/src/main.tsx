import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { queryClient } from '@/lib/queryClient';
import { routes } from '@/routes';
import { applyGlassMode } from '@/lib/glass';
import { startWebProfileSync } from '@/customization/profile';
import { startLinkRenderer } from '@/link/renderer';
import { startNeteaseScrobble } from '@/netease/scrobble';
import '@/styles/global.css';

const router = createBrowserRouter(routes);

// The desktop bridge only delivers validated local routes.
const desktop = (window as unknown as { cielDesktop?: { onDeepLink?: (cb: (route: string) => void) => () => void } }).cielDesktop;
desktop?.onDeepLink?.((route) => {
  if (route.startsWith('/') && !route.startsWith('//')) void router.navigate(route);
});

applyGlassMode();
startWebProfileSync();
startLinkRenderer();
startNeteaseScrobble();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
