import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';

import { InfoBanner } from '@/components/common/InfoBanner';
import { AuthShell, FormInput, PrimaryButton } from '@/components/brand';
import { startOtpVerificationFlow } from '@/features/auth/otp/startOtpVerificationFlow';
import {
  fieldErrorsFromZod,
  registerEmailSchema,
} from '@/features/professional/setup/schema';
import { sendProfessionalRegistrationOtp } from '@/services/api/professionalAuth';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalRegisterScreen() {
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  const onContinue = async () => {
    const parsed = registerEmailSchema.safeParse({ email });
    if (!parsed.success) {
      setErrors(fieldErrorsFromZod(parsed.error));
      return;
    }

    setErrors({});
    setPending(true);
    try {
      const result = await sendProfessionalRegistrationOtp(parsed.data.email);
      if (!result.ok) {
        Alert.alert('Could not send code', result.error.message ?? 'Try again.');
        return;
      }

      startOtpVerificationFlow({
        role: 'professional',
        email: parsed.data.email,
        purpose: 'professional_registration_email',
        codeDispatchConfirmed: true,
        resendAvailableAt: new Date(Date.now() + 60_000).toISOString(),
      });
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthShell
      headline="Grow your"
      accent="professional journey"
      points={['Reach new clients', 'Flexible schedule', 'Secure payments']}
      badge="Step 1 · Verify email"
      title="Create account"
      lead="Enter your email and we'll send a verification code"
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/professional/join'))}
      footer={
        <Pressable onPress={() => router.push('/auth?role=professional')} style={styles.linkWrap}>
          <Text style={styles.link}>Already registered? Sign in</Text>
        </Pressable>
      }
    >
      <InfoBanner
        tone="info"
        title="Same review process as the website"
        message="Complete the same fields and document uploads as the website. Applications stay pending until an admin approves."
      />
      <FormInput
        label="Email"
        icon="mail-outline"
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        placeholder="you@example.com"
      />
      <PrimaryButton
        label={pending ? 'Sending…' : 'Send verification code'}
        onPress={() => {
          void onContinue();
        }}
        loading={pending}
        disabled={pending}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  linkWrap: { paddingVertical: 8 },
  link: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.plum },
});
