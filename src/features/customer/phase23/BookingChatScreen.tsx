import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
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

import { ScreenHeader } from '@/features/customer/ui';
import { EmptyNote } from '@/features/customer/myspace/parts';
import { useCustomerState } from '@/features/customer/store';
import {
  chatAttachmentUrl,
  fetchBookingConversations,
  fetchBookingMessages,
  sendBookingMessage,
  type ChatMessage,
  type ChatPreview,
} from '@/services/api/phase23';
import { customer, customerFonts } from '@/theme';

export function BookingChatListScreen() {
  const signedIn = useCustomerState().session?.source === 'api';
  const query = useQuery({
    queryKey: ['v1', 'booking-chats'],
    queryFn: fetchBookingConversations,
    enabled: signedIn,
    refetchInterval: 20_000,
  });

  return (
    <View style={styles.page}>
      <ScreenHeader onBack={() => router.back()} />
      <View style={styles.pad}>
        <Text style={styles.title}>Booking messages</Text>
        <Text style={styles.intro}>The same conversations as the website, one thread for each booking.</Text>
        {!signedIn ? (
          <EmptyNote icon="lock-closed-outline" title="Sign in required" body="Sign in to read booking messages." actionLabel="Sign in" onAction={() => router.push('/auth')} />
        ) : query.isLoading ? (
          <ActivityIndicator color={customer.teal} />
        ) : query.isError ? (
          <EmptyNote
            icon="cloud-offline-outline"
            title="Could not load messages"
            body={query.error instanceof Error ? query.error.message : 'Check your connection and try again.'}
            actionLabel="Try again"
            onAction={() => void query.refetch()}
          />
        ) : (query.data?.conversations.length ?? 0) === 0 ? (
          <EmptyNote icon="chatbubbles-outline" title="No booking chats yet" body="A conversation appears here after you have a consultation booking." />
        ) : (
          query.data?.conversations.map((item) => <ConversationRow key={item.booking_id} item={item} />)
        )}
      </View>
    </View>
  );
}

function ConversationRow({ item }: { item: ChatPreview }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/account/chats/[bookingId]', params: { bookingId: String(item.booking_id) } })}
      style={styles.row}
    >
      <View style={styles.rowText}>
        <Text style={styles.name}>{item.professional?.name ?? 'YuktiOne professional'}</Text>
        <Text style={styles.meta} numberOfLines={1}>
          {item.service_name ?? `Booking #${item.booking_id}`}
          {item.last_message?.message ? ` · ${item.last_message.message}` : ''}
        </Text>
      </View>
      {item.unread_count > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{item.unread_count}</Text>
        </View>
      ) : (
        <Ionicons name="chevron-forward" size={18} color={customer.muted} />
      )}
    </Pressable>
  );
}

export function BookingChatThreadScreen({ bookingId }: { bookingId: number }) {
  const signedIn = useCustomerState().session?.source === 'api';
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const list = useRef<FlatList<ChatMessage>>(null);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<{ uri: string; fileName: string; mimeType: string } | null>(null);
  const query = useQuery({
    queryKey: ['v1', 'booking-chats', bookingId],
    queryFn: () => fetchBookingMessages(bookingId),
    enabled: signedIn && Number.isFinite(bookingId),
    refetchInterval: 8_000,
  });
  const send = useMutation({
    mutationFn: () => sendBookingMessage(bookingId, text, photo ?? undefined),
    onSuccess: () => {
      setText('');
      setPhoto(null);
      void query.refetch();
      void client.invalidateQueries({ queryKey: ['v1', 'booking-chats'] });
    },
  });

  const pickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    const asset = result.assets?.[0];
    if (result.canceled || !asset) return;
    const mimeType = asset.mimeType && ['image/jpeg', 'image/jpg', 'image/png'].includes(asset.mimeType) ? asset.mimeType : 'image/jpeg';
    setPhoto({
      uri: asset.uri,
      fileName: asset.fileName ?? `chat-${Date.now()}.jpg`,
      mimeType,
    });
  };

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader onBack={() => router.back()} />
      {!signedIn ? (
        <View style={styles.pad}>
          <EmptyNote icon="lock-closed-outline" title="Sign in required" body="Sign in to use this chat." actionLabel="Sign in" onAction={() => router.push('/auth')} />
        </View>
      ) : query.isLoading ? (
        <ActivityIndicator color={customer.teal} style={styles.loader} />
      ) : query.isError ? (
        <View style={styles.pad}>
          <EmptyNote
            icon="cloud-offline-outline"
            title="Messages unavailable"
            body={query.error instanceof Error ? query.error.message : 'Check your connection and try again.'}
            actionLabel="Try again"
            onAction={() => void query.refetch()}
          />
        </View>
      ) : (
        <FlatList
          ref={list}
          data={query.data ?? []}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.messages}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <EmptyNote icon="chatbubble-outline" title="No messages yet" body="Send a note to your expert about this booking." />
          }
          renderItem={({ item }) => <MessageBubble message={item} />}
        />
      )}
      {signedIn ? (
        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          {photo ? <Text style={styles.photoName}>Photo ready to send</Text> : null}
          {send.isError ? <Text style={styles.error}>{send.error instanceof Error ? send.error.message : 'Could not send.'}</Text> : null}
          <View style={styles.composerRow}>
            <Pressable accessibilityRole="button" accessibilityLabel="Attach a photo" onPress={() => void pickPhoto()} style={styles.iconBtn}>
              <Ionicons name="image-outline" size={22} color={customer.teal} />
            </Pressable>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Message"
              placeholderTextColor={customer.muted}
              multiline
              maxLength={5000}
              style={styles.input}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send message"
              disabled={send.isPending || (!text.trim() && !photo)}
              onPress={() => send.mutate()}
              style={[styles.send, (!text.trim() && !photo) && styles.sendOff]}
            >
              {send.isPending ? <ActivityIndicator color={customer.white} /> : <Ionicons name="send" size={18} color={customer.white} />}
            </Pressable>
          </View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const mine = message.sender_type === 'customer';
  const system = message.is_system_message || message.sender_type === 'system';
  const attachment = chatAttachmentUrl(message.attachment);
  if (system) {
    return (
      <View style={styles.system}>
        <Text style={styles.systemText}>{message.message}</Text>
        <Text style={styles.time}>{message.formatted_time}</Text>
      </View>
    );
  }
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
      <Text style={styles.sender}>{message.sender_name}</Text>
      {message.message ? <Text style={[styles.message, mine && styles.messageMine]}>{message.message}</Text> : null}
      {attachment ? <Text style={[styles.attachment, mine && styles.messageMine]}>{attachment}</Text> : null}
      <Text style={[styles.time, mine && styles.timeMine]}>
        {message.formatted_date} · {message.formatted_time}
        {mine ? (message.is_read ? ' · Read' : ' · Sent') : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: customer.canvas },
  pad: { padding: 16, gap: 12 },
  title: { fontFamily: customerFonts.bold, fontSize: 24, color: customer.navy },
  intro: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: customer.body },
  loader: { marginTop: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: customer.border,
  },
  rowText: { flex: 1, gap: 4 },
  name: { fontFamily: customerFonts.semibold, fontSize: 16, color: customer.navy },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: customer.muted },
  badge: { minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: customer.teal },
  badgeText: { fontFamily: customerFonts.bold, fontSize: 12, color: customer.white },
  messages: { padding: 16, gap: 10 },
  bubble: { maxWidth: '86%', borderRadius: 16, padding: 12, gap: 4 },
  mine: { alignSelf: 'flex-end', backgroundColor: customer.teal },
  theirs: { alignSelf: 'flex-start', backgroundColor: customer.white, borderWidth: 1, borderColor: customer.border },
  sender: { fontFamily: customerFonts.semibold, fontSize: 12, color: customer.muted },
  message: { fontFamily: customerFonts.regular, fontSize: 15, lineHeight: 21, color: customer.navy },
  messageMine: { color: customer.white },
  attachment: { fontFamily: customerFonts.regular, fontSize: 12, color: customer.tealDark },
  time: { fontFamily: customerFonts.regular, fontSize: 11, color: customer.muted },
  timeMine: { color: 'rgba(255,255,255,0.85)' },
  system: { alignSelf: 'center', maxWidth: '90%', gap: 2 },
  systemText: { fontFamily: customerFonts.regular, fontSize: 13, lineHeight: 18, color: customer.body, textAlign: 'center' },
  composer: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: customer.border, backgroundColor: customer.white, padding: 10, gap: 6 },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: customer.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: customerFonts.regular,
    fontSize: 15,
    color: customer.navy,
  },
  send: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: customer.teal },
  sendOff: { opacity: 0.45 },
  photoName: { fontFamily: customerFonts.regular, fontSize: 12, color: customer.body },
  error: { fontFamily: customerFonts.regular, fontSize: 13, color: customer.danger },
});
