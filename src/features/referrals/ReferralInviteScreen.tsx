import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Eyebrow, PrimaryButton, SecondaryButton } from '@/components/brand';
import { CustomerPage } from '@/features/customer/ui';
import {
  clearCapturedReferralCode,
  getCapturedReferralCode,
  setCapturedReferralCode,
} from '@/features/referrals/referralCaptureStore';
import { previewReferralCode, type ReferralPreview } from '@/services/api/referAndEarn';
import { brand, customerFonts } from '@/theme';

export function ReferralInviteScreen({ initialCode }: { initialCode?: string }) {
  const [code, setCode] = useState((initialCode ?? '').toUpperCase());
  const [preview, setPreview] = useState<ReferralPreview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mutate = useMutation({
    mutationFn: (value: string) => previewReferralCode(value),
    onSuccess: async (data) => {
      setPreview(data);
      setError(null);
      await setCapturedReferralCode(data.code);
    },
    onError: (err: Error) => {
      setPreview(null);
      setError(err.message || 'This referral code is invalid or unavailable.');
    },
  });

  useEffect(() => {
    let active = true;
    void (async () => {
      const stored = initialCode?.trim() || (await getCapturedReferralCode()) || '';
      if (!active) return;
      if (stored) {
        setCode(stored.toUpperCase());
        mutate.mutate(stored);
      }
    })();
    return () => {
      active = false;
    };
    // Intentionally run once on mount for deep-link / stored capture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <CustomerPage onBack={() => router.back()}>
      <View style={styles.intro}>
        <Eyebrow label="Invitation" />
        <Text style={styles.title} accessibilityRole="header">
          You&apos;re invited
        </Text>
        <Text style={styles.lead}>
          Enter a friend&apos;s YuktiOne referral code. Attribution is saved for signup — rewards follow
          existing campaign rules after a qualifying purchase.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Referral code</Text>
        <TextInput
          value={code}
          onChangeText={(value) => setCode(value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 32))}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="Enter code"
          placeholderTextColor={brand.grey}
          style={styles.input}
          accessibilityLabel="Referral code"
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {preview ? (
          <View style={styles.preview}>
            <Text style={styles.previewTitle}>
              {preview.inviter} invited you
              {preview.discount_label ? ` · ${preview.discount_label} off` : ''}
            </Text>
            {preview.campaign?.before_launch ? (
              <Text style={styles.previewNote}>
                Rewards launch soon. Your invite stays applied under existing first-touch rules.
              </Text>
            ) : null}
            <Text style={styles.previewCode}>Code {preview.code} saved for registration</Text>
          </View>
        ) : null}
        <PrimaryButton
          label={mutate.isPending ? 'Checking…' : 'Apply code'}
          loading={mutate.isPending}
          onPress={() => {
            if (code.trim().length < 6) {
              setError('Enter a valid referral code.');
              return;
            }
            mutate.mutate(code.trim());
          }}
        />
        <PrimaryButton label="Create account" onPress={() => router.push('/auth/sign-up')} />
        <SecondaryButton label="I already have an account" onPress={() => router.push('/auth')} />
        {preview ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void clearCapturedReferralCode();
              setPreview(null);
              setCode('');
            }}
            hitSlop={8}
          >
            <Text style={styles.clear}>Clear saved invite</Text>
          </Pressable>
        ) : null}
      </View>
    </CustomerPage>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 6 },
  title: {
    fontFamily: customerFonts.bold,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.7,
    color: brand.ink,
  },
  lead: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.grey },
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.silver,
    padding: 16,
    gap: 12,
  },
  label: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.ink },
  input: {
    borderWidth: 1,
    borderColor: brand.silver,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: customerFonts.semibold,
    fontSize: 16,
    letterSpacing: 1,
    color: brand.ink,
    backgroundColor: brand.pearlDeep,
  },
  error: { fontFamily: customerFonts.medium, fontSize: 13, color: '#B22742' },
  preview: {
    gap: 6,
    padding: 12,
    borderRadius: 12,
    backgroundColor: brand.plumSoft,
  },
  previewTitle: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.ink },
  previewNote: { fontFamily: customerFonts.regular, fontSize: 12, lineHeight: 18, color: brand.grey },
  previewCode: { fontFamily: customerFonts.medium, fontSize: 12, color: brand.plum },
  clear: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.grey,
    textAlign: 'center',
    paddingVertical: 4,
  },
});
