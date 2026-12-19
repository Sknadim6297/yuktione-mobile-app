import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { AuthRole } from '@/features/auth/types';

const ROLE_KEY = 'yuktione_active_auth_role';

let webMemoryRole: AuthRole | null = null;

function webStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function parseRole(value: string | null): AuthRole | null {
  return value === 'customer' || value === 'professional' ? value : null;
}

export async function getActiveAuthRole(): Promise<AuthRole | null> {
  if (Platform.OS === 'web') {
    return webMemoryRole ?? parseRole(webStorage()?.getItem(ROLE_KEY) ?? null);
  }
  return parseRole(await SecureStore.getItemAsync(ROLE_KEY));
}

export async function setActiveAuthRole(role: AuthRole): Promise<void> {
  if (Platform.OS === 'web') {
    webMemoryRole = role;
    webStorage()?.setItem(ROLE_KEY, role);
    return;
  }
  await SecureStore.setItemAsync(ROLE_KEY, role);
}

export async function clearActiveAuthRole(): Promise<void> {
  if (Platform.OS === 'web') {
    webMemoryRole = null;
    webStorage()?.removeItem(ROLE_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(ROLE_KEY);
}
