import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';

import { AuthShell, FormInput, PrimaryButton } from '@/components/brand';
import { InfoBanner } from '@/components/common/InfoBanner';
import {
  fieldErrorsFromZod,
  loginSchema,
} from '@/features/professional/setup/schema';
import { loginProfessional } from '@/services/api/professionalAuth';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalLoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  const completeLogin = async (forceLogin = false) => {
    setPending(true);
    try {
      const outcome = await loginProfessional({ email, password, forceLogin });
      if (outcome.kind === 'confirm_logout') {
        Alert.alert('Already signed in elsewhere', outcome.message, [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Continue here',
            onPress: () => {
              void completeLogin(true);
            },
          },
        ]);
        return;
      }
      if (outcome.kind === 'deactivated') {
        Alert.alert('Account deactivated', outcome.message);
        return;
      }
      if (outcome.kind === 'error') {
        Alert.alert('Sign-in failed', outcome.message);
        return;
      }

      const status = outcome.data.application_status;
      if (status === 'accepted') {
        router.replace('/professional/dashboard');
        return;
      }
      if (status === 'rejected') {
        router.replace('/professional/status/rejected');
        return;
      }
      router.replace('/professional/status/pending');
    } finally {
      setPending(false);
    }
  };

  const onSubmit = () => {
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(fieldErrorsFromZod(parsed.error));
      return;
    }
    setErrors({});
    void completeLogin(false);
  };

  return (
    <AuthShell
      headline="Welcome back to your"
      accent="practice."
      points={['Manage sessions & clients', 'Track your schedule']}
      badge="Professional"
      title="Professional sign in"
      lead="Sign in to continue to your practice"
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/professional/join'))}
      footer={
        <>
          <Pressable onPress={() => router.push('/professional/register')} style={styles.linkWrap}>
            <Text style={styles.link}>New here? Apply to join</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/professional/status/pending')}>
            <Text style={styles.linkMuted}>View application status</Text>
          </Pressable>
        </>
      }
    >
      <InfoBanner
        tone="info"
        title="Secure professional sign-in"
        message="Uses the same professional accounts as the website. Pending applications can sign in to check status."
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
      <FormInput
        label="Password"
        icon="lock-closed-outline"
        password
        autoComplete="password"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        placeholder="Minimum 6 characters"
      />
      <PrimaryButton label={pending ? 'Signing in…' : 'Sign in'} onPress={onSubmit} loading={pending} disabled={pending} />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  linkWrap: { paddingVertical: 8 },
  link: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.plum },
  linkMuted: { fontFamily: customerFonts.regular, fontSize: 12.5, color: brand.grey, marginTop: 4 },
});
