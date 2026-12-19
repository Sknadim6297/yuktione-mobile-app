import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '@/components/common/AppHeader';
import { InfoBanner } from '@/components/common/InfoBanner';
import { StepProgress } from '@/components/common/StepProgress';
import { Button, Screen } from '@/components/ui';
import { SETUP_STEPS } from '@/features/professional/constants';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { useSetupForm } from '@/features/professional/setup/SetupFormContext';
import {
  fieldErrorsFromZod,
  professionalSetupSchema,
} from '@/features/professional/setup/schema';
import { submitProfessionalRegistration } from '@/services/api/professionalRegistration';
import { brand, customerFonts, spacing } from '@/theme';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value || '—'}</Text>
    </View>
  );
}

export default function SetupReviewScreen() {
  const { values, reset } = useSetupForm();
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const onSubmit = async () => {
    if (submitting) return;
    const parsed = professionalSetupSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(Object.values(fieldErrorsFromZod(parsed.error)));
      return;
    }

    setErrors([]);
    setSubmitError(null);
    setSubmitting(true);
    setProgress(0);
    try {
      const result = await submitProfessionalRegistration(values, setProgress);
      if (!result.ok) {
        const first = result.error.errors ? Object.values(result.error.errors)[0]?.[0] : undefined;
        setSubmitError(first ?? result.error.message ?? 'Could not submit your application.');
        return;
      }
      reset();
      router.replace('/professional/status/pending');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader title="Professional registration" onBack={() => goBackProfessional('/professional/setup/experience')} />
      <StepProgress steps={[...SETUP_STEPS]} currentIndex={3} />

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Review your details</Text>
        <Row label="Name" value={`${values.first_name} ${values.last_name}`.trim()} />
        <Row label="Email" value={values.email} />
        <Row label="Phone" value={values.phone} />
        <Row label="Professional type" value={values.consultation_service_name || values.display_title} />
        <Row label="Display title" value={values.display_title} />
        <Row label="City" value={values.address} />
        <Row label="Education" value={values.education} />
        <Row label="Additional education" value={values.education2} />
        <Row label="Experience" value={values.experience} />
        <Row label="Qualification document" value={values.qualification_document?.fileName ?? ''} />
        <Row label="Identity proof" value={values.id_proof_document?.fileName ?? ''} />
        <Row label="Profile photo" value={values.profile_photo?.fileName ?? 'Not added'} />
        <Row label="Gallery" value={values.gallery.length ? `${values.gallery.length} image(s)` : 'Not added'} />
        {values.has_gst ? (
          <>
            <Row label="GST number" value={values.gst_number} />
            <Row label="GST state" value={values.state_name} />
            <Row label="GST certificate" value={values.gst_certificate?.fileName ?? ''} />
          </>
        ) : null}
      </View>

      {errors.length > 0 ? (
        <InfoBanner tone="error" title="Please fix missing fields" message={errors.join(' ')} />
      ) : null}
      {submitError ? (
        <InfoBanner tone="error" title="Could not submit application" message={submitError} />
      ) : null}
      {submitting ? (
        <InfoBanner
          tone="info"
          title="Submitting your application"
          message={`Uploading documents… ${Math.round(progress * 100)}%`}
        />
      ) : null}

      <View style={styles.actions}>
        <Button title="Back" variant="ghost" onPress={() => router.back()} disabled={submitting} />
        <Button
          title={submitting ? 'Submitting…' : 'Submit application'}
          onPress={() => void onSubmit()}
          loading={submitting}
          disabled={submitting}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  card: {
    backgroundColor: brand.white,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
    padding: 16,
    gap: 12,
  },
  cardTitle: {
    fontFamily: customerFonts.semibold,
    fontSize: 17,
    color: brand.ink,
    marginBottom: 4,
  },
  row: { gap: 2 },
  rowLabel: {
    fontFamily: customerFonts.medium,
    fontSize: 12,
    color: brand.grey,
  },
  rowValue: {
    fontFamily: customerFonts.regular,
    fontSize: 15,
    lineHeight: 21,
    color: brand.ink,
  },
  actions: {
    gap: spacing.md,
  },
});
