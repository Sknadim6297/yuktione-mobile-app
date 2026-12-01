import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '@/components/common/AppHeader';
import { InfoBanner } from '@/components/common/InfoBanner';
import { StepProgress } from '@/components/common/StepProgress';
import { Button, Screen } from '@/components/ui';
import { SETUP_STEPS } from '@/features/professional/constants';
import { useSetupForm } from '@/features/professional/setup/SetupFormContext';
import {
  fieldErrorsFromZod,
  professionalSetupSchema,
} from '@/features/professional/setup/schema';
import { openWebsitePath } from '@/services/website/openWebsite';
import { brand, customerFonts, spacing } from '@/theme';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value || '—'}</Text>
    </View>
  );
}

/**
 * Review step. ID proof + qualification documents are required by the website API.
 * Until native document pickers are wired into this form, submission opens the website
 * with the verified email so the applicant can finish uploads there. Auto-approve never happens.
 */
export default function SetupReviewScreen() {
  const { values } = useSetupForm();
  const [errors, setErrors] = useState<string[]>([]);

  const onSubmit = () => {
    const parsed = professionalSetupSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(Object.values(fieldErrorsFromZod(parsed.error)));
      return;
    }

    setErrors([]);
    void openWebsitePath('professionalRegister', {
      title: 'Upload documents to finish',
      message:
        'Your details are ready. YuktiOne still requires ID proof and qualification documents before an application can be submitted for admin review. Finish document upload on the website — the app will not auto-approve.',
    });
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader title="Professional setup" />
      <StepProgress steps={[...SETUP_STEPS]} currentIndex={4} />

      <InfoBanner
        tone="warning"
        title="Documents required before submission"
        message="Native multipart registration is live on the API. This screen still opens the website for ID proof and qualification uploads until mobile file pickers are attached to the draft."
      />

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Review your details</Text>
        <Row label="Name" value={`${values.first_name} ${values.last_name}`.trim()} />
        <Row label="Email" value={values.email} />
        <Row label="Phone" value={values.phone} />
        <Row label="City" value={values.address} />
        <Row label="Education" value={values.education} />
        <Row label="Additional education" value={values.education2} />
        <Row label="Experience" value={values.experience} />
        <Row label="Service" value={values.specialization} />
        <Row label="Comments" value={values.comments} />
      </View>

      {errors.length > 0 ? (
        <InfoBanner tone="error" title="Please fix missing fields" message={errors.join(' ')} />
      ) : null}

      <View style={styles.actions}>
        <Button title="Back" variant="ghost" onPress={() => router.back()} />
        <Button title="Finish on website" onPress={onSubmit} />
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
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
});
