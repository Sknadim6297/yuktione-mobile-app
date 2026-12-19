import { router } from 'expo-router';

import { professionalRouteForStatus } from '@/features/professional/session';
import {
  fetchApplicationStatus,
  fetchProfessionalMe,
  logoutProfessional,
} from '@/services/api/professionalAuth';

export async function requireAcceptedProfessionalSession(): Promise<
  | { ok: true }
  | { ok: false; redirected: true }
  | { ok: false; redirected: false; message: string }
> {
  const me = await fetchProfessionalMe();
  if (!me.ok) {
    if (me.status === 401 || me.status === 403) {
      router.replace('/auth?role=professional');
      return { ok: false, redirected: true };
    }
    return { ok: false, redirected: false, message: me.error.message ?? 'Could not load your professional session.' };
  }

  const status = await fetchApplicationStatus();
  if (!status.ok) {
    if (status.status === 401) {
      router.replace('/auth?role=professional');
      return { ok: false, redirected: true };
    }
    return {
      ok: false,
      redirected: false,
      message: status.error.message ?? 'Could not confirm your application status.',
    };
  }

  if (status.data.active === false) {
    await logoutProfessional();
    router.replace('/auth?role=professional');
    return { ok: false, redirected: true };
  }

  if (status.data.application_status !== 'accepted') {
    router.replace(professionalRouteForStatus(status.data.application_status, status.data.active ?? true));
    return { ok: false, redirected: true };
  }

  return { ok: true };
}
