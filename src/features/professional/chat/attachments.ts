import * as DocumentPicker from 'expo-document-picker';
import { Alert } from 'react-native';

import type { PickedUpload } from '@/features/professional/setup/uploads';

const MAX_BYTES = 10 * 1024 * 1024;

const BOOKING_TYPES = [
  'image/jpeg',
  'image/png',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

const ADMIN_TYPES = [
  ...BOOKING_TYPES,
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'image/gif',
];

function extensionOf(name: string): string {
  const leaf = name.split(/[\\/]/).pop() ?? '';
  const parts = leaf.split('.');
  return parts.length > 1 ? (parts.pop() ?? '').toLowerCase() : '';
}

export async function pickChatAttachment(kind: 'booking' | 'admin'): Promise<PickedUpload | null> {
  const allowedExt = kind === 'booking' ? ['jpg', 'jpeg', 'png', 'pdf', 'doc', 'docx'] : ['jpg', 'jpeg', 'png', 'gif', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'txt'];
  const result = await DocumentPicker.getDocumentAsync({
    type: kind === 'booking' ? BOOKING_TYPES : ADMIN_TYPES,
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const fileName = asset.name || `attachment.${extensionOf(asset.uri) || 'bin'}`;
  const ext = extensionOf(fileName);
  if (!allowedExt.includes(ext)) {
    Alert.alert(
      'Could not use that file',
      kind === 'booking'
        ? 'Choose a JPG, PNG, PDF, or Word file.'
        : 'Choose a PDF, Word, Excel, text, JPG, PNG, or GIF file.',
    );
    return null;
  }
  if (asset.size && asset.size > MAX_BYTES) {
    Alert.alert('Could not use that file', 'Attachments must be 10 MB or smaller.');
    return null;
  }
  return {
    uri: asset.uri,
    fileName,
    mimeType: asset.mimeType || 'application/octet-stream',
    size: asset.size,
  };
}
