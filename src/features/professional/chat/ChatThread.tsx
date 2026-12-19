import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton } from '@/components/ui';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import type { PickedUpload } from '@/features/professional/setup/uploads';
import {
  downloadProfessionalChatFile,
  openProfessionalChatFile,
  type ChatAttachment,
  type ProfessionalChatMessage,
} from '@/services/api/professionalChats';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

type FailedDraft = {
  local_id: string;
  message: string;
  file: PickedUpload | null;
};

export function ChatThread({
  title,
  subtitle,
  loading,
  error,
  messages,
  hasMore,
  loadingMore,
  mineType,
  emptyTitle,
  emptyBody,
  onRetryLoad,
  onLoadMore,
  onSend,
  onPickAttachment,
  onBack,
}: {
  title: string;
  subtitle: string;
  loading: boolean;
  error: string | null;
  messages: ProfessionalChatMessage[];
  hasMore: boolean;
  loadingMore: boolean;
  mineType: string;
  emptyTitle: string;
  emptyBody: string;
  onRetryLoad: () => void;
  onLoadMore: () => void;
  onSend: (message: string, file: PickedUpload | null) => Promise<string | null>;
  onPickAttachment: () => Promise<PickedUpload | null>;
  onBack?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<ProfessionalChatMessage>>(null);
  const [text, setText] = useState('');
  const [file, setFile] = useState<PickedUpload | null>(null);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState<FailedDraft[]>([]);
  const [toast, setToast] = useState<ProfessionalToastState>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});

  const rows: ProfessionalChatMessage[] = [
    ...messages,
    ...failed.map((item) => ({
      id: -1,
      local_id: item.local_id,
      local_status: 'failed' as const,
      message: item.message || (item.file ? item.file.fileName : ''),
      sender_id: 0,
      sender_type: mineType,
      sender_name: 'You',
      is_read: false,
      is_system_message: false,
    })),
  ];

  useEffect(() => {
    if (messages.length === 0) return;
    const timer = setTimeout(() => list.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(timer);
  }, [messages.length, failed.length]);

  const send = async (draft?: FailedDraft) => {
    const nextText = draft ? draft.message : text.trim();
    const nextFile = draft ? draft.file : file;
    if (sending || (!nextText && !nextFile)) return;
    setSending(true);
    const errorMessage = await onSend(nextText, nextFile);
    setSending(false);
    if (errorMessage) {
      const localId = draft?.local_id ?? `failed-${Date.now()}`;
      setFailed((current) => {
        const without = current.filter((item) => item.local_id !== localId);
        return [...without, { local_id: localId, message: nextText, file: nextFile }];
      });
      if (!draft) {
        setText('');
        setFile(null);
      }
      setToast({ tone: 'error', message: errorMessage });
      return;
    }
    if (draft) setFailed((current) => current.filter((item) => item.local_id !== draft.local_id));
    else {
      setText('');
      setFile(null);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
    >
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <AppHeader title={title} subtitle={subtitle} onBack={onBack} />
      </View>

      {loading ? (
        <View style={styles.pad}>
          <LoadingSkeleton height={72} borderRadius={16} />
          <LoadingSkeleton height={72} borderRadius={16} />
          <LoadingSkeleton height={72} borderRadius={16} />
        </View>
      ) : error ? (
        <View style={styles.pad}>
          <EmptyState title="Messages unavailable" description={error} actionLabel="Try again" onAction={onRetryLoad} tone="alert" />
        </View>
      ) : (
        <FlatList
          ref={list}
          data={rows}
          keyExtractor={(item) => item.local_id ?? String(item.id)}
          contentContainerStyle={styles.messages}
          ListHeaderComponent={
            hasMore ? (
              <Pressable
                accessibilityRole="button"
                onPress={onLoadMore}
                style={styles.more}
                disabled={loadingMore}
              >
                <Text style={styles.moreText}>{loadingMore ? 'Loading earlier messages…' : 'Load earlier messages'}</Text>
              </Pressable>
            ) : undefined
          }
          ListEmptyComponent={<EmptyState title={emptyTitle} description={emptyBody} />}
          renderItem={({ item }) => (
            <MessageBubble
              message={item}
              mine={item.sender_type === mineType}
              previewUri={item.attachment?.download_path ? previews[item.attachment.download_path] : undefined}
              onPreview={async (attachment) => {
                if (!attachment.is_image) {
                  try {
                    await openProfessionalChatFile(attachment.download_path, attachment.name || attachment.original_name || 'attachment');
                  } catch (caught) {
                    setToast({
                      tone: 'error',
                      message: caught instanceof Error ? caught.message : 'Could not open this attachment.',
                    });
                  }
                  return;
                }
                try {
                  const uri = await downloadProfessionalChatFile(
                    attachment.download_path,
                    attachment.name || attachment.original_name || 'image.jpg',
                  );
                  setPreviews((current) => ({ ...current, [attachment.download_path]: uri }));
                } catch (caught) {
                  setToast({
                    tone: 'error',
                    message: caught instanceof Error ? caught.message : 'Could not preview this attachment.',
                  });
                }
              }}
              onRetry={
                item.local_status === 'failed'
                  ? () => {
                      const draft = failed.find((row) => row.local_id === item.local_id);
                      if (draft) void send(draft);
                    }
                  : undefined
              }
            />
          )}
        />
      )}

      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        {file ? (
          <View style={styles.fileChip}>
            <Text style={styles.fileName} numberOfLines={1}>
              {file.fileName}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Remove attachment" onPress={() => setFile(null)}>
              <Ionicons name="close" size={16} color={brand.ink} />
            </Pressable>
          </View>
        ) : null}
        <View style={styles.composerRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Attach a file"
            onPress={() => {
              void hapticSelection();
              void onPickAttachment().then((picked) => {
                if (picked) setFile(picked);
              });
            }}
            style={styles.iconBtn}
          >
            <Ionicons name="attach-outline" size={22} color={brand.plum} />
          </Pressable>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Message"
            placeholderTextColor={brand.grey}
            multiline
            maxLength={5000}
            style={styles.input}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send message"
            disabled={sending || (!text.trim() && !file)}
            onPress={() => void send()}
            style={[styles.send, (sending || (!text.trim() && !file)) && styles.sendOff]}
          >
            {sending ? <ActivityIndicator color={brand.white} /> : <Ionicons name="send" size={18} color={brand.white} />}
          </Pressable>
        </View>
      </View>
      <ProfessionalToast toast={toast} onHide={() => setToast(null)} />
    </KeyboardAvoidingView>
  );
}

function MessageBubble({
  message,
  mine,
  previewUri,
  onPreview,
  onRetry,
}: {
  message: ProfessionalChatMessage;
  mine: boolean;
  previewUri?: string;
  onPreview: (attachment: ChatAttachment) => void;
  onRetry?: () => void;
}) {
  const attachments = [
    ...(message.attachment ? [message.attachment] : []),
    ...(message.attachments ?? []),
  ];
  if (message.is_system_message || message.sender_type === 'system') {
    return (
      <View style={styles.system}>
        <Text style={styles.systemText}>{message.message}</Text>
        <Text style={styles.time}>{message.formatted_time}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
      <Text style={[styles.sender, mine && styles.mineText]}>{mine ? 'You' : message.sender_name}</Text>
      {message.message ? <Text style={[styles.body, mine && styles.mineText]}>{message.message}</Text> : null}
      {attachments.map((attachment) => (
        <Pressable
          key={attachment.download_path}
          accessibilityRole="button"
          onPress={() => onPreview(attachment)}
          style={[styles.attachment, mine && styles.attachmentMine]}
        >
          {previewUri && attachment.is_image ? (
            <Image source={{ uri: previewUri }} style={styles.preview} contentFit="cover" />
          ) : (
            <Ionicons name={attachment.is_image ? 'image-outline' : 'document-outline'} size={16} color={mine ? brand.white : brand.plum} />
          )}
          <Text style={[styles.attachmentName, mine && styles.mineText]} numberOfLines={2}>
            {attachment.name || attachment.original_name || 'Attachment'}
            {attachment.human_file_size ? ` · ${attachment.human_file_size}` : ''}
          </Text>
        </Pressable>
      ))}
      <Text style={[styles.time, mine && styles.mineMuted]}>
        {[message.formatted_date, message.formatted_time].filter(Boolean).join(' · ')}
        {mine ? (message.local_status === 'failed' ? ' · Failed' : message.is_read ? ' · Read' : ' · Sent') : ''}
      </Text>
      {onRetry ? (
        <Pressable accessibilityRole="button" onPress={onRetry}>
          <Text style={styles.retry}>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: brand.pearl },
  header: { backgroundColor: brand.pearl, paddingHorizontal: 16 },
  pad: { padding: 16, gap: 12 },
  messages: { padding: 16, gap: 10, flexGrow: 1 },
  more: { alignSelf: 'center', paddingVertical: 8 },
  moreText: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.plum },
  bubble: { maxWidth: '86%', borderRadius: 16, padding: 12, gap: 4 },
  mine: { alignSelf: 'flex-end', backgroundColor: brand.plum },
  theirs: { alignSelf: 'flex-start', backgroundColor: brand.white, borderWidth: 1, borderColor: brand.divider },
  sender: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.grey },
  body: { fontFamily: customerFonts.regular, fontSize: 15, lineHeight: 21, color: brand.ink },
  mineText: { color: brand.white },
  mineMuted: { color: 'rgba(255,255,255,0.85)' },
  time: { fontFamily: customerFonts.regular, fontSize: 11, color: brand.grey },
  system: { alignSelf: 'center', maxWidth: '90%', gap: 2 },
  systemText: { fontFamily: customerFonts.regular, fontSize: 13, lineHeight: 18, color: brand.grey, textAlign: 'center' },
  attachment: {
    marginTop: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: brand.divider,
    padding: 8,
    gap: 6,
  },
  attachmentMine: { borderColor: 'rgba(255,255,255,0.3)' },
  attachmentName: { fontFamily: customerFonts.medium, fontSize: 12, color: brand.ink },
  preview: { width: '100%', height: 140, borderRadius: 8 },
  retry: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.white, marginTop: 4 },
  composer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: brand.divider,
    backgroundColor: brand.white,
    padding: 10,
    gap: 6,
  },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: brand.divider,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: customerFonts.regular,
    fontSize: 15,
    color: brand.ink,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.plum,
  },
  sendOff: { opacity: 0.45 },
  fileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    backgroundColor: brand.pearl,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  fileName: { flex: 1, fontFamily: customerFonts.medium, fontSize: 12, color: brand.ink },
});
