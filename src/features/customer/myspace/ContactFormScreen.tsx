import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Eyebrow, PrimaryButton } from '@/components/brand';
import { useCustomerState } from '@/features/customer/store';
import { CustomerPage } from '@/features/customer/ui';
import { submitContactMessage } from '@/services/api/profileContent';
import { brand, customerFonts } from '@/theme';

export function ContactFormScreen({
  title = 'Contact us',
  defaultSubject = 'Help request',
}: {
  title?: string;
  defaultSubject?: string;
}) {
  const session = useCustomerState().session;
  const [name, setName] = useState(session?.name ?? '');
  const [email, setEmail] = useState(session?.email ?? '');
  const [phone, setPhone] = useState(session?.phone ?? '');
  const [subject, setSubject] = useState(defaultSubject);
  const [message, setMessage] = useState('');
  const [verify, setVerify] = useState('');
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const submit = useMutation({
    mutationFn: () =>
      submitContactMessage({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        subject: subject.trim() || undefined,
        message: message.trim(),
        verify: verify.trim(),
      }),
    onSuccess: (text) => {
      setBanner({ tone: 'success', text });
      setMessage('');
      setVerify('');
    },
    onError: (error: Error) => setBanner({ tone: 'error', text: error.message }),
  });

  return (
    <CustomerPage onBack={() => router.back()}>
      <View style={styles.intro}>
        <Eyebrow label="Support" />
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.lead}>
          Send a message to the YuktiOne team. This uses the same contact form as the website.
        </Text>
      </View>

      {banner ? (
        <View style={[styles.banner, banner.tone === 'success' ? styles.ok : styles.bad]}>
          <Text style={[styles.bannerText, { color: banner.tone === 'success' ? '#23744D' : '#B22742' }]}>
            {banner.text}
          </Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <Field label="Full name" value={name} onChangeText={setName} />
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
        <Field label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="number-pad" maxLength={10} />
        <Field label="Subject" value={subject} onChangeText={setSubject} />
        <Field label="Message" value={message} onChangeText={setMessage} multiline />
        <Field
          label="Verification: what is 2 + 2?"
          value={verify}
          onChangeText={setVerify}
          keyboardType="number-pad"
          maxLength={1}
        />
        <PrimaryButton
          label={submit.isPending ? 'Sending…' : 'Send message'}
          loading={submit.isPending}
          onPress={() => {
            setBanner(null);
            submit.mutate();
          }}
        />
      </View>
    </CustomerPage>
  );
}

function Field({
  label,
  value,
  onChangeText,
  multiline,
  ...rest
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: 'default' | 'email-address' | 'number-pad';
  maxLength?: number;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        style={[styles.input, multiline && styles.area]}
        multiline={multiline}
        placeholderTextColor={brand.grey}
        {...rest}
      />
    </View>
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
  banner: {
    borderRadius: 12,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ok: { backgroundColor: '#E7F5EE', borderColor: '#BFE3CF' },
  bad: { backgroundColor: '#FDECEE', borderColor: '#F3C1C9' },
  bannerText: { fontFamily: customerFonts.medium, fontSize: 13, lineHeight: 18 },
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.silver,
    padding: 16,
    gap: 12,
  },
  field: { gap: 6 },
  label: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.ink },
  input: {
    borderWidth: 1,
    borderColor: brand.silver,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontFamily: customerFonts.regular,
    fontSize: 14,
    color: brand.ink,
    backgroundColor: brand.pearlDeep,
  },
  area: { minHeight: 110, textAlignVertical: 'top' },
});
