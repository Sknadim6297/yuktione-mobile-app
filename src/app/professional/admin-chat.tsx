import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { pickChatAttachment } from '@/features/professional/chat/attachments';
import { ChatThread } from '@/features/professional/chat/ChatThread';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import {
  fetchProfessionalAdminThread,
  sendProfessionalAdminMessage,
  type ProfessionalChatMessage,
} from '@/services/api/professionalChats';

export default function ProfessionalAdminChatScreen() {
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ProfessionalChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const messagesRef = useRef<ProfessionalChatMessage[]>([]);
  messagesRef.current = messages;

  const load = useCallback(async (mode: 'initial' | 'poll' | 'more' = 'initial') => {
    if (mode === 'more') setLoadingMore(true);
    else if (mode === 'initial' && messagesRef.current.length === 0) setLoading(true);
    try {
      const session = await requireAcceptedProfessionalSession();
      if (!session.ok) {
        if (!session.redirected) setError(session.message);
        return;
      }
      const beforeId = mode === 'more' ? messagesRef.current[0]?.id : undefined;
      const result = await fetchProfessionalAdminThread(beforeId);
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        if (mode !== 'poll' || messagesRef.current.length === 0) {
          setError(result.error.message ?? 'Could not load admin support chat.');
        }
        return;
      }
      setError(null);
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
      setHasMore(result.data.has_more || (mode === 'poll' && messagesRef.current.length > result.data.messages.length));
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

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
      title="Admin support"
      subtitle="YuktiOne team"
      loading={loading}
      error={error}
      messages={messages}
      hasMore={hasMore}
      loadingMore={loadingMore}
      mineType="professional"
      emptyTitle="No support messages yet"
      emptyBody="Message the YuktiOne admin team for account or booking support."
      onRetryLoad={() => void load('initial')}
      onLoadMore={() => void load('more')}
      onBack={() => goBackProfessional('/professional/messages')}
      onPickAttachment={() => pickChatAttachment('admin')}
      onSend={async (message, file) => {
        const result = await sendProfessionalAdminMessage(message, file);
        if (!result.ok) return result.error.message ?? 'Could not send this message.';
        await load('poll');
        return null;
      }}
    />
  );
}
