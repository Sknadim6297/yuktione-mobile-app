import { router, type Href } from 'expo-router';

export function professionalBackFallback(pathname: string): Href {
  if (
    pathname.startsWith('/professional/setup')
    || pathname === '/professional/register'
    || pathname === '/professional/verify-otp'
    || pathname === '/professional/join'
    || pathname === '/professional/login'
  ) {
    return '/professional/join';
  }
  if (pathname === '/professional/forgot-password' || pathname === '/professional/reset-password') {
    return '/auth?role=professional';
  }
  if (pathname.startsWith('/professional/status/resubmit')) {
    return '/professional/status/rejected';
  }
  if (pathname.startsWith('/professional/status')) {
    return '/auth?role=professional';
  }
  return '/professional/dashboard';
}

/** Return to the previous professional screen, or a safe professional fallback. */
export function goBackProfessional(fallback: Href = '/professional/dashboard') {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace(fallback);
}
