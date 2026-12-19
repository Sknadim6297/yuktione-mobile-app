import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking, Platform } from 'react-native';

import {
  DOCUMENT_MAX_BYTES,
  DOCUMENT_MIME_TYPES,
  IMAGE_MAX_BYTES,
  IMAGE_MIME_TYPES,
} from '@/features/professional/constants';

export type PickedUpload = {
  uri: string;
  fileName: string;
  mimeType: string;
  size?: number;
};

const DOCUMENT_EXTENSIONS = [
  'pdf',
  'jpg',
  'jpeg',
  'png',
  'doc',
  'docx',
  'txt',
  'bmp',
  'gif',
  'tiff',
  'webp',
];

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'bmp', 'gif', 'tiff', 'webp'];

function extensionOf(name: string): string {
  const leaf = name.split(/[\\/]/).pop() ?? '';
  const parts = leaf.split('.');
  return parts.length > 1 ? (parts.pop() ?? '').toLowerCase() : '';
}

function mimeFromName(name: string, fallback = 'application/octet-stream'): string {
  const ext = extensionOf(name);
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'bmp') return 'image/bmp';
  if (ext === 'tif' || ext === 'tiff') return 'image/tiff';
  if (ext === 'txt') return 'text/plain';
  if (ext === 'doc') return 'application/msword';
  if (ext === 'docx') {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  return fallback;
}

function draftDirectory(): Directory {
  const dir = new Directory(Paths.document, 'professional-setup');
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

export function isImageUpload(file: PickedUpload | null | undefined): boolean {
  if (!file) return false;
  return file.mimeType.startsWith('image/') || IMAGE_EXTENSIONS.includes(extensionOf(file.fileName));
}

export function validateUpload(
  file: PickedUpload,
  kind: 'document' | 'image',
): string | null {
  const ext = extensionOf(file.fileName);
  const allowedExt = kind === 'document' ? DOCUMENT_EXTENSIONS : IMAGE_EXTENSIONS;
  const allowedMime: readonly string[] = kind === 'document' ? DOCUMENT_MIME_TYPES : IMAGE_MIME_TYPES;
  const maxBytes = kind === 'document' ? DOCUMENT_MAX_BYTES : IMAGE_MAX_BYTES;
  const mimeOk =
    allowedMime.includes(file.mimeType) ||
    (kind === 'document' && file.mimeType.startsWith('image/')) ||
    allowedExt.includes(ext);

  if (!mimeOk) {
    return kind === 'document'
      ? 'Choose a PDF, Word, text, or image file.'
      : 'Choose a JPG, PNG, GIF, or WebP image.';
  }
  if (file.size != null && file.size > maxBytes) {
    return kind === 'document'
      ? 'File size should not exceed 10MB.'
      : 'Image size should not exceed 5MB.';
  }
  return null;
}

async function persistPickedFile(file: PickedUpload): Promise<PickedUpload> {
  try {
    const dir = draftDirectory();
    const safeName = `${Date.now()}-${file.fileName.replace(/[^\w.\-]+/g, '_')}`;
    const destination = new File(dir, safeName);
    const source = new File(file.uri);
    if (source.exists) {
      await source.copy(destination);
      return { ...file, uri: destination.uri, fileName: file.fileName };
    }
  } catch {
    // Keep the original picker URI if a local copy cannot be created.
  }
  return file;
}

async function ensureLibraryPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  const current = await ImagePicker.getMediaLibraryPermissionsAsync();
  if (current.granted) return true;
  const requested = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (requested.granted) return true;
  Alert.alert(
    'Photos access needed',
    'Allow photo library access in settings to choose an image.',
    [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open settings', onPress: () => void Linking.openSettings() },
    ],
  );
  return false;
}

export async function pickDocumentUpload(): Promise<PickedUpload | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [...DOCUMENT_MIME_TYPES],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const fileName = asset.name || `document.${extensionOf(asset.uri) || 'pdf'}`;
  const picked: PickedUpload = {
    uri: asset.uri,
    fileName,
    mimeType: asset.mimeType || mimeFromName(fileName),
    size: asset.size,
  };
  const error = validateUpload(picked, 'document');
  if (error) {
    Alert.alert('Could not use that file', error);
    return null;
  }
  return persistPickedFile(picked);
}

export async function pickImageUpload(options?: { square?: boolean }): Promise<PickedUpload | null> {
  const allowed = await ensureLibraryPermission();
  if (!allowed) return null;

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: Boolean(options?.square),
    aspect: options?.square ? [1, 1] : undefined,
    quality: 0.85,
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  const mimeType = (asset.mimeType || mimeFromName(asset.fileName || asset.uri, 'image/jpeg')).toLowerCase();
  const fileName =
    asset.fileName ||
    `image.${mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg'}`;
  const picked: PickedUpload = {
    uri: asset.uri,
    fileName,
    mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
    size: asset.fileSize,
  };
  const error = validateUpload(picked, 'image');
  if (error) {
    Alert.alert('Could not use that image', error);
    return null;
  }
  return persistPickedFile(picked);
}

export async function pickGalleryUploads(): Promise<PickedUpload[]> {
  const allowed = await ensureLibraryPermission();
  if (!allowed) return [];

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    quality: 0.85,
  });
  if (result.canceled) return [];

  const picked: PickedUpload[] = [];
  for (const asset of result.assets) {
    const mimeType = (asset.mimeType || mimeFromName(asset.fileName || asset.uri, 'image/jpeg')).toLowerCase();
    const fileName =
      asset.fileName ||
      `gallery.${mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg'}`;
    const item: PickedUpload = {
      uri: asset.uri,
      fileName,
      mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
      size: asset.fileSize,
    };
    const error = validateUpload(item, 'image');
    if (error) {
      Alert.alert('Could not use that image', error);
      continue;
    }
    picked.push(await persistPickedFile(item));
  }
  return picked;
}

export function appendUpload(form: FormData, field: string, file: PickedUpload | null | undefined): void {
  if (!file) return;
  form.append(field, {
    uri: file.uri,
    name: file.fileName,
    type: file.mimeType,
  } as unknown as Blob);
}
