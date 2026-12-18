import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { PrimaryButton, SecondaryButton } from '@/components/brand';
import {
  fetchAppVersionCheck,
  getInstalledAppIdentity,
  isTrustedUpdateUrl,
  type AppVersionCheck,
} from '@/services/api/appVersion';
import { brand, customerFonts } from '@/theme';

/** Min gap between foreground re-checks (ms). */
const FOREGROUND_RECHECK_MS = 15 * 60 * 1000;

type PromptKind = 'optional' | 'mandatory';

/**
 * Server-controlled native update prompt. Fail-open: API errors never lock the app.
 */
export function AppUpdateGate() {
  const [prompt, setPrompt] = useState<{ kind: PromptKind; check: AppVersionCheck } | null>(null);
  const [opening, setOpening] = useState(false);
  const dismissedKeyRef = useRef<string | null>(null);
  const lastCheckAtRef = useRef(0);
  const inFlightRef = useRef(false);
  const appStateRef = useRef(AppState.currentState);

  const runCheck = useCallback(async (force = false) => {
    if (Platform.OS === 'web') return;
    if (inFlightRef.current) return;

    const now = Date.now();
    if (!force && now - lastCheckAtRef.current < FOREGROUND_RECHECK_MS) {
      return;
    }

    const identity = getInstalledAppIdentity();
    if (identity.platform === 'web') return;

    inFlightRef.current = true;
    lastCheckAtRef.current = now;
    try {
      const check = await fetchAppVersionCheck(identity.platform, identity.version, identity.build);
      if (!check) {
        // Unverified / unavailable API — do not lock or prompt.
        setPrompt((current) => (current?.kind === 'mandatory' ? null : current));
        return;
      }

      if (check.update_required && check.can_open_store && check.store_url) {
        setPrompt({ kind: 'mandatory', check });
        return;
      }

      if (check.update_available && check.can_open_store && check.store_url) {
        const key = `${check.platform}:${check.latest_version}:${check.latest_build}`;
        if (dismissedKeyRef.current === key) {
          setPrompt((current) => (current?.kind === 'mandatory' ? current : null));
          return;
        }
        setPrompt({ kind: 'optional', check });
        return;
      }

      setPrompt(null);
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    void runCheck(true);
  }, [runCheck]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      const wasBackground =
        appStateRef.current === 'background' || appStateRef.current === 'inactive';
      appStateRef.current = next;
      if (wasBackground && next === 'active') {
        void runCheck(false);
      }
    });
    return () => sub.remove();
  }, [runCheck]);

  const openStore = async () => {
    const url = prompt?.check.store_url;
    if (!url || !isTrustedUpdateUrl(url) || opening) return;
    setOpening(true);
    try {
      await Linking.openURL(url);
    } catch {
      // Keep modal open; user can retry.
    } finally {
      setOpening(false);
      // Recheck soon after returning from the store listing.
      setTimeout(() => {
        void runCheck(true);
      }, 800);
    }
  };

  const dismissOptional = () => {
    if (!prompt || prompt.kind !== 'optional') return;
    const { check } = prompt;
    dismissedKeyRef.current = `${check.platform}:${check.latest_version}:${check.latest_build}`;
    setPrompt(null);
  };

  if (!prompt) return null;

  const title =
    prompt.check.update_title?.trim() ||
    (prompt.kind === 'mandatory' ? 'Update Required' : 'Update Available');
  const message =
    prompt.check.update_message?.trim() ||
    (prompt.kind === 'mandatory'
      ? 'This version of YuktiOne is no longer supported. Please update to continue.'
      : 'A newer version of YuktiOne is available.');
  const notes = prompt.check.release_notes?.trim();

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={prompt.kind === 'optional' ? dismissOptional : () => undefined}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          disabled={prompt.kind === 'mandatory'}
          onPress={prompt.kind === 'optional' ? dismissOptional : undefined}
          accessibilityRole="button"
          accessibilityLabel={prompt.kind === 'optional' ? 'Dismiss update prompt' : undefined}
        />
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.eyebrow}>YuktiOne</Text>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <ScrollView style={styles.bodyScroll} bounces={false}>
            <Text style={styles.message}>{message}</Text>
            {notes ? <Text style={styles.notes}>{notes}</Text> : null}
          </ScrollView>
          <PrimaryButton
            label="Update Now"
            loading={opening}
            onPress={() => {
              void openStore();
            }}
          />
          {prompt.kind === 'optional' ? (
            <SecondaryButton label="Maybe Later" onPress={dismissOptional} />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,16,24,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: brand.white,
    borderRadius: 18,
    padding: 20,
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.silver,
  },
  eyebrow: {
    fontFamily: customerFonts.semibold,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: brand.plum,
  },
  title: {
    fontFamily: customerFonts.bold,
    fontSize: 22,
    lineHeight: 28,
    color: brand.ink,
  },
  bodyScroll: {
    maxHeight: 220,
  },
  message: {
    fontFamily: customerFonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: brand.ink,
  },
  notes: {
    marginTop: 10,
    fontFamily: customerFonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: brand.grey,
  },
});
