import { router } from 'expo-router';

import { getActiveAuthRole } from '@/services/api/activeRoleStorage';
import {
  clearProfessionalSession,
  fetchApplicationStatus,
  fetchProfessionalMe,
  hasProfessionalAuthToken,
  type ApiProfessional,
} from '@/services/api/professionalAuth';

export type ProfessionalDestination =
  | '/professional/dashboard'
  | '/professional/status/pending'
  | '/professional/status/rejected'
  | '/auth?role=professional';

export function professionalRouteForStatus(
  status: string | null | undefined,
  active = true,
): ProfessionalDestination {
  if (!active) return '/auth?role=professional';
  if (status === 'accepted') return '/professional/dashboard';
  if (status === 'rejected') return '/professional/status/rejected';
  return '/professional/status/pending';
}

export async function restoreProfessionalSession(): Promise<{
  professional: ApiProfessional;
  destination: ProfessionalDestination;
} | null> {
  const token = await hasProfessionalAuthToken();
  if (!token) return null;

  const me = await fetchProfessionalMe();
  if (!me.ok) {
    if (me.status === 401 || me.status === 403) {
      await clearProfessionalSession();
    }
    return null;
  }

  const status = await fetchApplicationStatus();
  const applicationStatus = status.ok
    ? status.data.application_status
    : me.data.professional.status;
  const active = status.ok ? status.data.active !== false : me.data.professional.active;

  if (!active) {
    await clearProfessionalSession();
    return null;
  }

  return {
    professional: me.data.professional,
    destination: professionalRouteForStatus(applicationStatus, active),
  };
}

export async function restoreActiveProfessionalRoute(
  customerSessionActive: boolean,
): Promise<ProfessionalDestination | null> {
  const role = await getActiveAuthRole();
  if (role === 'customer') return null;
  if (role !== 'professional' && customerSessionActive) return null;
  const session = await restoreProfessionalSession();
  return session?.destination ?? null;
}

export function replaceProfessionalDestination(destination: ProfessionalDestination): void {
  router.replace(destination);
}
