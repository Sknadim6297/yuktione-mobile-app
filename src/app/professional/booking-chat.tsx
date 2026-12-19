import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { pickChatAttachment } from '@/features/professional/chat/attachments';
import { ChatThread } from '@/features/professional/chat/ChatThread';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import {
  fetchProfessionalBookingThread,
  sendProfessionalBookingMessage,
  type ProfessionalChatMessage,
} from '@/services/api/professionalChats';

export default function ProfessionalBookingChatScreen() {
  const params = useLocalSearchParams<{ bookingId?: string }>();
  const bookingId = params.bookingId && /^\d+$/.test(params.bookingId) ? Number(params.bookingId) : null;
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('Customer chat');
  const [subtitle, setSubtitle] = useState('Booking conversation');
  const [messages, setMessages] = useState<ProfessionalChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const messagesRef = useRef<ProfessionalChatMessage[]>([]);
  messagesRef.current = messages;

  const load = useCallback(
    async (mode: 'initial' | 'poll' | 'more' = 'initial') => {
      if (!bookingId) {
        setError('This booking chat is not available.');
        setLoading(false);
        return;
      }
      if (mode === 'more') setLoadingMore(true);
      else if (mode === 'initial' && messagesRef.current.length === 0) setLoading(true);
      try {
        const session = await requireAcceptedProfessionalSession();
        if (!session.ok) {
          if (!session.redirected) setError(session.message);
          return;
        }
        const beforeId = mode === 'more' ? messagesRef.current[0]?.id : undefined;
        const result = await fetchProfessionalBookingThread(bookingId, beforeId);
        if (!result.ok) {
          if (result.status === 401) {
            router.replace('/auth?role=professional');
            return;
          }
          if (mode !== 'poll' || messagesRef.current.length === 0) {
            setError(result.error.message ?? 'Could not load this conversation.');
          }
          return;
        }
        setError(null);
        setTitle(result.data.booking.customer_name || `Booking #${bookingId}`);
        setSubtitle(result.data.booking.service_name || `Booking #${bookingId}`);
        setHasMore(mode === 'more' ? result.data.has_more : result.data.has_more || hasMore);
        setMessages((current) => {
          if (mode === 'more') {
            const ids = new Set(current.map((item) => item.id));
            return [...result.data.messages.filter((item) => !ids.has(item.id)), ...current];
          }
          if (mode === 'poll' && current.length > result.data.messages.length) {
            const latestIds = new Set(result.data.messages.map((item) => item.id));
            const older = current.filter((item) => !latestIds.has(item.id) && item.id < (result.data.messages[0]?.id ?? 0));
            return [...older, ...result.data.messages];
          }
          return result.data.messages;
        });
        if (mode !== 'more') setHasMore(result.data.has_more || (mode === 'poll' && messagesRef.current.length > result.data.messages.length));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [bookingId, hasMore],
  );

  useFocusEffect(
    useCallback(() => {
      void load('initial');
      const timer = setInterval(() => {
        void load('poll');
      }, 5000);
      return () => clearInterval(timer);
    }, [load]),
  );

  return (
    <ChatThread
      title={title}
      subtitle={subtitle}
      loading={loading}
      error={error}
      messages={messages}
      hasMore={hasMore}
      loadingMore={loadingMore}
      mineType="professional"
      emptyTitle="No messages yet"
      emptyBody="Send a note to the customer about this booking."
      onRetryLoad={() => void load('initial')}
      onLoadMore={() => void load('more')}
      onBack={() => goBackProfessional('/professional/messages')}
      onPickAttachment={() => pickChatAttachment('booking')}
      onSend={async (message, file) => {
        if (!bookingId) return 'This booking chat is not available.';
        const result = await sendProfessionalBookingMessage(bookingId, message, file);
        if (!result.ok) return result.error.message ?? 'Could not send this message.';
        await load('poll');
        return null;
      }}
    />
  );
}
