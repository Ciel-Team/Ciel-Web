import { Navigate, useLocation } from 'react-router';
import type { ReactNode } from 'react';

const COMPLETE = 'ciel:onboarding-complete';
export const RETURN_KEY = 'ciel:onboarding-return';

export function finishOnboarding(): void {
  localStorage.setItem(COMPLETE, '1');
}

export function OnboardingGate({ children }: { children: ReactNode }) {
  const location = useLocation();
  if (localStorage.getItem(COMPLETE) !== '1') {
    const destination = location.pathname === '/' ? '/home' : location.pathname + location.search + location.hash;
    sessionStorage.setItem(RETURN_KEY, destination);
    return <Navigate to="/onboarding" replace />;
  }
  return children;
}
