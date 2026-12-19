import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppHeader } from '@/components/common/AppHeader';
import { InfoBanner } from '@/components/common/InfoBanner';
import { OptionChips } from '@/components/common/OptionChips';
import { StepProgress } from '@/components/common/StepProgress';
import { Button, Input, Screen } from '@/components/ui';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import {
  CITY_OPTIONS,
  EXPERIENCE_OPTIONS,
  SETUP_STEPS,
} from '@/features/professional/constants';
import { useSetupForm } from '@/features/professional/setup/SetupFormContext';
import {
  fieldErrorsFromZod,
  professionalDetailsSchema,
} from '@/features/professional/setup/schema';
import {
  fetchConsultationOfferings,
  fetchProfessionalRegisterOptions,
  type ConsultationOffering,
} from '@/services/api/professionalRegistration';
import { brand, spacing } from '@/theme';

export default function SetupQualificationsScreen() {
  const { values, updateValues } = useSetupForm();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [cities, setCities] = useState<string[]>([...CITY_OPTIONS]);
  const [offerings, setOfferings] = useState<ConsultationOffering[]>([]);

  const loadOptions = async () => {
    setLoading(true);
    setLoadError(null);
    const result = await fetchProfessionalRegisterOptions();
    if (!result.ok) {
      setLoadError(result.error.message ?? 'Could not load registration options.');
      setLoading(false);
      return;
    }
    setCategories(result.data.expert_categories ?? []);
    if (result.data.cities?.length) setCities(result.data.cities);
    setLoading(false);
  };

  useEffect(() => {
    void loadOptions();
  }, []);

  useEffect(() => {
    if (!values.expert_category_id) {
      setOfferings([]);
      return;
    }
    let active = true;
    void fetchConsultationOfferings(values.expert_category_id).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setOfferings([]);
        return;
      }
      setOfferings(result.data.services ?? []);
    });
    return () => {
      active = false;
    };
  }, [values.expert_category_id]);

  const onNext = () => {
    const parsed = professionalDetailsSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrorsFromZod(parsed.error));
      return;
    }
    setErrors({});
    router.push('/professional/setup/experience');
  };

  return (
    <Screen scroll keyboardAware contentStyle={styles.content}>
      <AppHeader title="Professional registration" onBack={() => goBackProfessional('/professional/setup/basic')} />
      <StepProgress steps={[...SETUP_STEPS]} currentIndex={1} />

      {loading ? <ActivityIndicator color={brand.plum} /> : null}
      {loadError ? (
        <InfoBanner
          tone="error"
          title="Could not load categories"
          message={loadError}
        />
      ) : null}

      <View style={styles.form}>
        <OptionChips
          label="Main category"
          options={categories.map((category) => ({
            label: category.name,
            value: String(category.id),
          }))}
          value={values.expert_category_id || undefined}
          onChange={(expert_category_id) =>
            updateValues({
              expert_category_id,
              consultation_service_id: '',
              consultation_service_name: '',
            })
          }
          error={errors.expert_category_id}
        />
        <OptionChips
          label="Professional type"
          options={offerings.map((service) => ({
            label: service.name,
            value: String(service.id),
          }))}
          value={values.consultation_service_id || undefined}
          onChange={(consultation_service_id) => {
            const selected = offerings.find((item) => String(item.id) === consultation_service_id);
            updateValues({
              consultation_service_id,
              consultation_service_name: selected?.name ?? '',
            });
          }}
          error={errors.consultation_service_id}
        />
        {!values.expert_category_id ? (
          <InfoBanner
            tone="info"
            title="Select a category first"
            message="Professional types load from the same consultation offerings used on the website."
          />
        ) : null}
        <Input
          label="Display title (optional)"
          value={values.display_title}
          onChangeText={(display_title) => updateValues({ display_title })}
          placeholder="Defaults to professional type"
        />
        <OptionChips
          label="Professional experience"
          options={[...EXPERIENCE_OPTIONS]}
          value={
            values.experience
              ? (values.experience as (typeof EXPERIENCE_OPTIONS)[number]['value'])
              : undefined
          }
          onChange={(experience) => updateValues({ experience })}
          error={errors.experience}
        />
        <OptionChips
          label="Location"
          options={cities.map((city) => ({ label: city, value: city }))}
          value={values.address || undefined}
          onChange={(address) => updateValues({ address })}
          error={errors.address}
        />
        <Input
          label="Education or qualification"
          value={values.education}
          onChangeText={(education) => updateValues({ education })}
          error={errors.education}
          placeholder="Your education or qualification"
        />
        <Input
          label="Additional education (optional)"
          value={values.education2}
          onChangeText={(education2) => updateValues({ education2 })}
          error={errors.education2}
          placeholder="Additional qualification"
        />
        <Input
          label="Comments (optional)"
          value={values.comments}
          onChangeText={(comments) => updateValues({ comments })}
          error={errors.comments}
          multiline
          style={{ minHeight: 96, textAlignVertical: 'top' }}
          placeholder="Anything else reviewers should know"
        />
      </View>

      <View style={styles.actions}>
        <Button title="Back" variant="ghost" onPress={() => router.back()} />
        <Button title={loadError ? 'Retry' : 'Continue'} onPress={loadError ? () => void loadOptions() : onNext} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  form: {
    gap: spacing.lg,
  },
  actions: {
    gap: spacing.md,
  },
});
