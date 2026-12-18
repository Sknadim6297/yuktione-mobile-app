import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking, Platform } from 'react-native';

export type PickedProfileImage = {
  uri: string;
  fileName: string;
  mimeType: string;
};

function mimeFromUri(uri: string, pickerMime?: string): string {
  const normalized = (pickerMime || '').toLowerCase();
  if (normalized === 'image/jpg' || normalized === 'image/jpeg') return 'image/jpeg';
  if (normalized === 'image/png' || normalized === 'image/gif' || normalized === 'image/webp') {
    return normalized;
  }
  if (normalized.startsWith('image/')) return normalized;
  const lower = uri.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

function fileNameFromUri(uri: string, mime: string): string {
  const ext = mime === 'image/png' ? 'png' : mime === 'image/gif' ? 'gif' : 'jpg';
  const leaf = uri.split(/[\\/]/).pop() ?? '';
  if (leaf && /\.\w+$/.test(leaf)) return leaf;
  return `profile.${ext}`;
}

async function ensureLibraryPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  const current = await ImagePicker.getMediaLibraryPermissionsAsync();
  if (current.granted) return true;
  const requested = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (requested.granted) return true;
  Alert.alert(
    'Photos access needed',
    'Allow photo library access in settings to choose a profile picture.',
    [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open settings', onPress: () => void Linking.openSettings() },
    ],
  );
  return false;
}

/** Picks a single image from the library. Returns null if cancelled or unavailable. */
export async function pickProfileImageFromLibrary(): Promise<PickedProfileImage | null> {
  const allowed = await ensureLibraryPermission();
  if (!allowed) return null;

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.85,
  });

  if (result.canceled || !result.assets[0]) return null;

  const asset = result.assets[0];
  const mimeType = mimeFromUri(asset.uri, asset.mimeType ?? undefined);
  return {
    uri: asset.uri,
    fileName: fileNameFromUri(asset.uri, mimeType),
    mimeType,
  };
}