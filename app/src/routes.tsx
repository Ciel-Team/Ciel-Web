import { Navigate, type RouteObject } from 'react-router';
import { lazy, Suspense } from 'react';
import { notFound, pageElement, pages } from '@/pageRegistry';
import { AppShell } from '@/shell/AppShell';
import { OnboardingGate } from '@/onboarding/gate';
import { AppLockGate } from '@/security/AppLockGate';
const OnboardingPage = lazy(() => import('@/onboarding/OnboardingPage'));

export const routes: RouteObject[] = [{ element: <AppLockGate />, children: [
  { path: '/onboarding', element: <Suspense fallback={null}><OnboardingPage /></Suspense> },
  { path: '/auth/callback', element: pageElement(pages.find((page) => page.path === '/auth/callback')!) },
  {
    element: <OnboardingGate><AppShell /></OnboardingGate>,
    children: [
      { index: true, element: <Navigate to="/home" replace /> },
      ...pages.filter((page) => page.path !== '/auth/callback').map((page) => ({ path: page.path, element: pageElement(page) })),
      { path: notFound.path, element: pageElement(notFound) },
    ],
  },
] }];
