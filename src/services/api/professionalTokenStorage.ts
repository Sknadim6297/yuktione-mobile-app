import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** Separate from customer Sanctum token so roles never share a bearer. */
const PRO_TOKEN_KEY = 'yuktione_professional_auth_token';

let webMemoryToken: string | null = null;

function webStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export async function getProfessionalAuthToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return webMemoryToken ?? webStorage()?.getItem(PRO_TOKEN_KEY) ?? null;
  }
  return SecureStore.getItemAsync(PRO_TOKEN_KEY);
}

export async function setProfessionalAuthToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    webMemoryToken = token;
    webStorage()?.setItem(PRO_TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(PRO_TOKEN_KEY, token);
}

export async function clearProfessionalAuthToken(): Promise<void> {
  if (Platform.OS === 'web') {
    webMemoryToken = null;
    webStorage()?.removeItem(PRO_TOKEN_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(PRO_TOKEN_KEY);
}
