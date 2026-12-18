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

import { EmptyNote } from '@/features/customer/myspace/parts';
import { useCustomerState } from '@/features/customer/store';
import { ScreenHeader } from '@/features/customer/ui';
import {
  fetchSupportChat,
  sendSupportChatMessage,
  type SupportChatMessage,
} from '@/services/api/profileContent';
import { brand, customer, customerFonts } from '@/theme';

export function SupportChatScreen() {
  const signedIn = useCustomerState().session?.source === 'api';
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const list = useRef<FlatList<SupportChatMessage>>(null);
  const [text, setText] = useState('');

  const query = useQuery({
    queryKey: ['v1', 'my', 'support-chat'],
    queryFn: fetchSupportChat,
    enabled: signedIn,
    refetchInterval: 15_000,
  });

  const send = useMutation({
    mutationFn: sendSupportChatMessage,
    onSuccess: async () => {
      setText('');
      await client.invalidateQueries({ queryKey: ['v1', 'my', 'support-chat'] });
    },
  });

  return (
    <View style={styles.page}>
      <ScreenHeader onBack={() => router.back()} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={8}
      >
        <View style={styles.pad}>
          <Text style={styles.title}>Message support</Text>
          <Text style={styles.intro}>Chat with the YuktiOne team — same support conversation as the website.</Text>
        </View>

        {!signedIn ? (
          <View style={styles.pad}>
            <EmptyNote
              icon="lock-closed-outline"
              title="Sign in required"
              body="Sign in to message YuktiOne support."
              actionLabel="Sign in"
              onAction={() => router.push('/auth')}
            />
          </View>
        ) : query.isLoading ? (
          <ActivityIndicator color={customer.teal} style={{ marginTop: 24 }} />
        ) : query.isError ? (
          <View style={styles.pad}>
            <EmptyNote
              icon="cloud-offline-outline"
              title="Could not open support chat"
              body={query.error.message}
              actionLabel="Try again"
              onAction={() => void query.refetch()}
            />
          </View>
        ) : (
          <FlatList
            ref={list}
            data={query.data?.messages ?? []}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.list}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
            ListEmptyComponent={
              <EmptyNote
                icon="chatbubble-outline"
                title="No messages yet"
                body="Ask about bookings, payments or your account. Avoid sharing phone numbers or emails here."
              />
            }
            renderItem={({ item }) => (
              <View style={[styles.bubble, item.from_customer ? styles.mine : styles.theirs]}>
                <Text style={[styles.bubbleText, item.from_customer && styles.mineText]}>{item.body}</Text>
              </View>
            )}
          />
        )}

        {signedIn && !query.isError ? (
          <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            {send.isError ? (
              <Text style={styles.error}>
                {send.error instanceof Error ? send.error.message : 'Could not send message.'}
              </Text>
            ) : null}
            <View style={styles.composerRow}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Write a message"
                placeholderTextColor={brand.grey}
                style={styles.input}
                multiline
                maxLength={1000}
              />
              <Pressable
                accessibilityRole="button"
                disabled={send.isPending || text.trim().length === 0}
                onPress={() => send.mutate(text.trim())}
                style={[styles.send, (send.isPending || text.trim().length === 0) && styles.sendDisabled]}
              >
                {send.isPending ? (
                  <ActivityIndicator color={brand.white} />
                ) : (
                  <Text style={styles.sendText}>Send</Text>
                )}
              </Pressable>
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: customer.canvas },
  flex: { flex: 1 },
  pad: { paddingHorizontal: 16, gap: 6 },
  title: { fontFamily: customerFonts.bold, fontSize: 26, color: brand.ink },
  intro: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.grey, marginBottom: 8 },
  list: { paddingHorizontal: 16, paddingBottom: 16, gap: 8, flexGrow: 1 },
  bubble: {
    maxWidth: '82%',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  mine: { alignSelf: 'flex-end', backgroundColor: brand.plum },
  theirs: { alignSelf: 'flex-start', backgroundColor: brand.white, borderWidth: StyleSheet.hairlineWidth, borderColor: brand.silver },
  bubbleText: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.ink },
  mineText: { color: brand.white },
  composer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: brand.silver,
    backgroundColor: brand.white,
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 8,
  },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: brand.silver,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: customerFonts.regular,
    fontSize: 14,
    color: brand.ink,
  },
  send: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: brand.plum,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.45 },
  sendText: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.white },
  error: { fontFamily: customerFonts.medium, fontSize: 12, color: '#B22742' },
});
