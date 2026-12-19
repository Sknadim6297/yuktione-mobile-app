import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { buildVersionedApiUrl } from '@/constants/config';
import type { PickedUpload } from '@/features/professional/setup/uploads';
import { apiMultipartRequest, apiRequest } from '@/services/api/client';
import { getProfessionalAuthToken } from '@/services/api/professionalTokenStorage';
import type { ApiResult } from '@/services/api/types';

export type ChatAttachment = {
  id?: number;
  name?: string;
  original_name?: string;
  extension?: string;
  is_image?: boolean;
  human_file_size?: string;
  download_path: string;
};

export type ProfessionalChatMessage = {
  id: number;
  booking_id?: number;
  chat_id?: number;
  message: string | null;
  attachment?: ChatAttachment | null;
  attachments?: ChatAttachment[];
  sender_id: number;
  sender_type: string;
  sender_name: string;
  is_read: boolean;
  is_system_message: boolean;
  created_at?: string | null;
  formatted_time?: string | null;
  formatted_date?: string | null;
  local_status?: 'sending' | 'failed';
  local_id?: string;
};

export type BookingConversation = {
  booking_id: number;
  customer_name?: string | null;
  service_name?: string | null;
  status?: string | null;
  last_message?: {
    id: number;
    message?: string | null;
    sender_type: string;
    has_attachment: boolean;
    created_at?: string | null;
  } | null;
  unread_count: number;
};

export type BookingConversationsResponse = {
  status: string;
  total_unread: number;
  conversations: BookingConversation[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
};

export type BookingThreadResponse = {
  status: string;
  booking: {
    id: number;
    customer_name?: string | null;
    service_name?: string | null;
    status?: string | null;
  };
  messages: ProfessionalChatMessage[];
  has_more: boolean;
  unread_count: number;
};

export type AdminThreadResponse = {
  status: string;
  chat: {
    id: number;
    chat_type: string;
    last_message_at?: string | null;
  };
  messages: ProfessionalChatMessage[];
  has_more: boolean;
  unread_count: number;
};

export type ChatUnreadResponse = {
  status: string;
  booking_unread: number;
  admin_unread: number;
  total_unread: number;
  admin: {
    chat_id?: number | null;
    title: string;
    last_message?: {
      id: number;
      message?: string | null;
      sender_name?: string | null;
      created_at?: string | null;
    } | null;
    unread_count: number;
  };
};

async function professionalJson<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<ApiResult<T>> {
  return apiRequest<T>({ method, path, body, authRole: 'professional' });
}

export function fetchProfessionalChatUnread() {
  return professionalJson<ChatUnreadResponse>('GET', '/professional/chats/unread');
}

export function fetchProfessionalBookingConversations(query: { search?: string; page?: number } = {}) {
  const params = new URLSearchParams();
  if (query.search) params.set('search', query.search);
  if (query.page) params.set('page', String(query.page));
  const suffix = params.toString() ? `?${params.toString()}` : '';
  return professionalJson<BookingConversationsResponse>('GET', `/professional/chats/bookings${suffix}`);
}

export function fetchProfessionalBookingThread(bookingId: number, beforeId?: number) {
  const params = new URLSearchParams();
  if (beforeId) params.set('before_id', String(beforeId));
  const suffix = params.toString() ? `?${params.toString()}` : '';
  return professionalJson<BookingThreadResponse>('GET', `/professional/chats/bookings/${bookingId}${suffix}`);
}

export function fetchProfessionalAdminThread(beforeId?: number) {
  const params = new URLSearchParams();
  if (beforeId) params.set('before_id', String(beforeId));
  const suffix = params.toString() ? `?${params.toString()}` : '';
  return professionalJson<AdminThreadResponse>('GET', `/professional/chats/admin${suffix}`);
}

function appendUpload(form: FormData, file: PickedUpload) {
  form.append('attachment', {
    uri: file.uri,
    name: file.fileName,
    type: file.mimeType,
  } as unknown as Blob);
}

export async function sendProfessionalBookingMessage(
  bookingId: number,
  message: string,
  file?: PickedUpload | null,
) {
  if (!file) {
    return professionalJson<{ status: string; duplicate?: boolean; message: ProfessionalChatMessage }>(
      'POST',
      `/professional/chats/bookings/${bookingId}`,
      { message },
    );
  }
  const form = new FormData();
  if (message.trim()) form.append('message', message.trim());
  appendUpload(form, file);
  return apiMultipartRequest<{ status: string; duplicate?: boolean; message: ProfessionalChatMessage }>({
    path: `/professional/chats/bookings/${bookingId}`,
    form,
    authRole: 'professional',
  });
}

export async function sendProfessionalAdminMessage(message: string, file?: PickedUpload | null) {
  if (!file) {
    return professionalJson<{ status: string; duplicate?: boolean; message: ProfessionalChatMessage }>(
      'POST',
      '/professional/chats/admin',
      { message },
    );
  }
  const form = new FormData();
  if (message.trim()) form.append('message', message.trim());
  appendUpload(form, file);
  return apiMultipartRequest<{ status: string; duplicate?: boolean; message: ProfessionalChatMessage }>({
    path: '/professional/chats/admin',
    form,
    authRole: 'professional',
  });
}

export async function downloadProfessionalChatFile(path: string, fileName: string) {
  const token = await getProfessionalAuthToken();
  if (!token) throw new Error('Sign in required to open this attachment.');
  const dir = new Directory(Paths.cache, 'professional-chat');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const safeName = (fileName || 'attachment').replace(/[^\w.\-]+/g, '_');
  const destination = new File(dir, `${Date.now()}_${safeName}`);
  const downloaded = await File.downloadFileAsync(buildVersionedApiUrl(path), destination, {
    headers: {
      Accept: '*/*',
      Authorization: `Bearer ${token}`,
    },
    idempotent: true,
  });
  return downloaded.uri;
}

export async function openProfessionalChatFile(path: string, fileName: string) {
  const uri = await downloadProfessionalChatFile(path, fileName);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri);
  }
  return uri;
}
