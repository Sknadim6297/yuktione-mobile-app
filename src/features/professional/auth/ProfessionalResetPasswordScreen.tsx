import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';

import { AuthShell, FormInput, PrimaryButton } from '@/components/brand';
import { AuthNotice, AuthSwitch } from '@/features/auth/AuthParts';
import { validateAuthIdentifier } from '@/features/auth/validation';
import { resetProfessionalPassword } from '@/services/api/professionalAuth';

function tokenFromInput(value: string): string {
  const trimmed = value.trim();
  try {
    const url = new URL(trimmed);
    return url.searchParams.get('token')?.trim() || trimmed;
  } catch {
    const match = trimmed.match(/[?&]token=([^&]+)/i);
    return match?.[1] ? decodeURIComponent(match[1]) : trimmed;
  }
}

export function ProfessionalResetPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string; token?: string }>();
  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [token, setToken] = useState(typeof params.token === 'string' ? params.token : '');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ ok: boolean; message: string }>();
  const [busy, setBusy] = useState(false);

  const canSubmit = useMemo(
    () => email.trim() && token.trim() && password && confirmation,
    [confirmation, email, password, token],
  );

  const submit = () => {
    if (busy) return;
    const next: Record<string, string> = {};
    const identity = validateAuthIdentifier(email);
    if (!identity.ok || identity.kind !== 'email') next.email = 'Enter the professional email address.';
    const resetToken = tokenFromInput(token);
    if (!resetToken) next.token = 'Enter the reset code from your email.';
    if (password.length < 8) next.password = 'Password must be at least 8 characters.';
    if (password !== confirmation) next.confirmation = 'Password confirmation does not match.';
    setErrors(next);
    if (Object.keys(next).length || !identity.ok) return;

    setBusy(true);
    setNotice(undefined);
    void resetProfessionalPassword({
      email: identity.normalized,
      token: resetToken,
      password,
      passwordConfirmation: confirmation,
    })
      .then((response) => {
        if (!response.ok) {
          setNotice({
            ok: false,
            message: response.error.errors?.email?.[0] ?? response.error.message ?? 'Could not reset the password.',
          });
          return;
        }
        setNotice({ ok: true, message: response.data.message });
      })
      .catch(() => setNotice({ ok: false, message: 'Something went wrong. Please try again.' }))
      .finally(() => setBusy(false));
  };

  return (
    <AuthShell
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/professional/forgot-password'))}
      badge="Professional account"
      title="Reset password"
      lead="Enter the reset code from your email and choose a new password."
      footer={
        <AuthSwitch
          prompt="Remembered it?"
          action="Back to sign in"
          onPress={() => router.replace('/auth?role=professional')}
        />
      }
    >
      <FormInput
        label="Email address"
        icon="mail-outline"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
      />
      <FormInput
        label="Reset code"
        icon="key-outline"
        value={token}
        onChangeText={setToken}
        error={errors.token}
        autoCapitalize="none"
        placeholder="Paste the code or reset link"
      />
      <FormInput
        label="New password"
        icon="lock-closed-outline"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        password
        autoCapitalize="none"
      />
      <FormInput
        label="Confirm password"
        icon="lock-closed-outline"
        value={confirmation}
        onChangeText={setConfirmation}
        error={errors.confirmation}
        password
        autoCapitalize="none"
      />
      {notice ? <AuthNotice tone={notice.ok ? 'success' : 'error'} message={notice.message} /> : null}
      <PrimaryButton
        label={notice?.ok ? 'Sign in' : 'Reset password'}
        onPress={notice?.ok ? () => router.replace('/auth?role=professional') : submit}
        loading={busy}
        disabled={!notice?.ok && !canSubmit}
      />
    </AuthShell>
  );
}
