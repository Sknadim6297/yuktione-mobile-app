import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { AuthShell, FormInput, PrimaryButton } from '@/components/brand';
import { isApiConfigured } from '@/constants/config';
import { AuthNotice, AuthSwitch } from '@/features/auth/AuthParts';
import { validateAuthIdentifier } from '@/features/auth/validation';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { requestProfessionalPasswordReset } from '@/services/api/professionalAuth';
import { brand, customerFonts } from '@/theme';

export function ProfessionalForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const [result, setResult] = useState<{ ok: boolean; message: string }>();
  const [busy, setBusy] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setTimeout(() => setCooldownSeconds((remaining) => Math.max(0, remaining - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldownSeconds]);

  const submit = () => {
    if (busy || cooldownSeconds > 0) return;
    const identity = validateAuthIdentifier(email);
    if (!identity.ok || identity.kind !== 'email') {
      setEmailError('Enter the email address on your professional account.');
      return;
    }
    if (!isApiConfigured()) {
      setResult({ ok: false, message: 'The app is not connected to the YuktiOne server yet. Please try again later.' });
      return;
    }
    setBusy(true);
    setResult(undefined);
    void requestProfessionalPasswordReset(identity.normalized)
      .then((response) => {
        setResult({
          ok: response.ok,
          message: response.ok
            ? response.data.message
            : (response.error.message ?? 'Something went wrong. Please try again.'),
        });
        if (response.ok) setCooldownSeconds(60);
      })
      .catch(() => setResult({ ok: false, message: 'Something went wrong. Please try again.' }))
      .finally(() => setBusy(false));
  };

  return (
    <AuthShell
      onBack={() => goBackProfessional('/auth?role=professional')}
      badge="Professional recovery"
      title="Forgot password?"
      lead="Enter your registered professional email and we'll send a reset code."
      footer={
        <AuthSwitch
          prompt="Have a reset code?"
          action="Reset password"
          onPress={() => router.push('/professional/reset-password')}
        />
      }
    >
      <FormInput
        label="Email address"
        icon="mail-outline"
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          setEmailError(undefined);
          if (result) setResult(undefined);
        }}
        error={emailError}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        returnKeyType="send"
        onSubmitEditing={submit}
      />
      {result ? <AuthNotice tone={result.ok ? 'success' : 'error'} message={result.message} /> : null}
      <PrimaryButton
        label={cooldownSeconds > 0 ? `Send again in ${cooldownSeconds}s` : result?.ok ? 'Send again' : 'Send reset code'}
        icon="mail-outline"
        onPress={submit}
        loading={busy}
        disabled={cooldownSeconds > 0}
      />
      {result?.ok ? (
        <Text style={styles.hint} onPress={() => router.push({ pathname: '/professional/reset-password', params: { email } })}>
          Enter the reset code from your email
        </Text>
      ) : null}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  hint: {
    textAlign: 'center',
    fontFamily: customerFonts.semibold,
    fontSize: 13.5,
    color: brand.plum,
  },
});
