import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import {
  createOtherInformation,
  fetchOtherInformationRecord,
  updateOtherInformation,
} from '@/services/api/professionalServices';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

type ServiceRow = { name: string; price: string };
type EducationRow = { college: string; degree: string };

export default function ProfessionalOtherInformationFormScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = params.id && /^\d+$/.test(params.id) ? Number(params.id) : null;
  const [loading, setLoading] = useState(Boolean(editingId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heading, setHeading] = useState('');
  const [statement, setStatement] = useState('');
  const [services, setServices] = useState<ServiceRow[]>([{ name: '', price: '' }]);
  const [education, setEducation] = useState<EducationRow[]>([{ college: '', degree: '' }]);
  const [toast, setToast] = useState<ProfessionalToastState>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const session = await requireAcceptedProfessionalSession();
      if (!session.ok) {
        if (!session.redirected) setError(session.message);
        return;
      }
      if (!editingId) return;
      const result = await fetchOtherInformationRecord(editingId);
      if (!result.ok) {
        setError(result.error.message ?? 'Could not load this record.');
        return;
      }
      const record = result.data.record;
      setHeading(record.sub_heading ?? '');
      setStatement(record.education_statement ?? '');
      setServices(
        record.requested_service.length
          ? record.requested_service.map((name, index) => ({ name, price: String(record.price[index] ?? '') }))
          : [{ name: '', price: '' }],
      );
      setEducation(
        record.college_name.length
          ? record.college_name.map((college, index) => ({ college, degree: record.degree[index] ?? '' }))
          : [{ college: '', degree: '' }],
      );
    } finally {
      setLoading(false);
    }
  }, [editingId]);

  useEffect(() => {
    void load();
  }, [load]);

  const onSave = async () => {
    if (!heading.trim()) {
      setToast({ tone: 'error', message: 'Services details are required.' });
      return;
    }
    if (services.some((row) => !row.name.trim() || row.price.trim() === '')) {
      setToast({ tone: 'error', message: 'Each requested service needs a name and price.' });
      return;
    }
    setSaving(true);
    const input = {
      sub_heading: heading.trim(),
      requested_service: services.map((row) => row.name.trim()),
      price: services.map((row) => row.price.trim()),
      education_statement: statement.trim(),
      college_name: education.map((row) => row.college.trim()),
      degree: education.map((row) => row.degree.trim()),
    };
    const result = editingId ? await updateOtherInformation(editingId, input) : await createOtherInformation(input);
    setSaving(false);
    if (!result.ok) {
      const first = result.error.errors ? Object.values(result.error.errors)[0]?.[0] : null;
      setToast({ tone: 'error', message: first ?? result.error.message ?? 'Could not save other information.' });
      return;
    }
    router.replace('/professional/other-information');
  };

  return (
    <View style={styles.root}>
      <Screen scroll padded contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader
          title={editingId ? 'Edit other information' : 'Add other information'}
          subtitle="Professional"
          showBack
          onBack={() => goBackProfessional('/professional/other-information')}
        />
        {loading ? <LoadingSkeleton height={220} borderRadius={16} /> : null}
        {error && !loading ? (
          <EmptyState title="Could not open this form" description={error} actionLabel="Back" onAction={() => router.replace('/professional/other-information')} tone="alert" />
        ) : null}

        {!loading && !error ? (
          <>
            <FormInput label="Services details" value={heading} onChangeText={setHeading} multiline />
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Requested services</Text>
              {services.map((row, index) => (
                <View key={`service-${index}`} style={styles.group}>
                  <FormInput
                    label="Requested service"
                    value={row.name}
                    onChangeText={(name) => setServices((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, name } : item)))}
                  />
                  <FormInput
                    label="Price"
                    value={row.price}
                    keyboardType="decimal-pad"
                    onChangeText={(price) => setServices((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, price } : item)))}
                  />
                  {services.length > 1 ? (
                    <Pressable onPress={() => setServices((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                      <Text style={styles.link}>Remove service</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
              <PrimaryButton
                label="Add service"
                onPress={() => {
                  if (services.length >= 20) {
                    setToast({ tone: 'error', message: 'You can add up to 20 requested services.' });
                    return;
                  }
                  void hapticSelection();
                  setServices((current) => [...current, { name: '', price: '' }]);
                }}
              />
            </View>

            <FormInput label="Education statement" value={statement} onChangeText={setStatement} multiline />
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Education</Text>
              {education.map((row, index) => (
                <View key={`education-${index}`} style={styles.group}>
                  <FormInput
                    label="College name"
                    value={row.college}
                    onChangeText={(college) => setEducation((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, college } : item)))}
                  />
                  <FormInput
                    label="Degree"
                    value={row.degree}
                    onChangeText={(degree) => setEducation((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, degree } : item)))}
                  />
                  {education.length > 1 ? (
                    <Pressable onPress={() => setEducation((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                      <Text style={styles.link}>Remove education</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
              <PrimaryButton
                label="Add education"
                onPress={() => {
                  if (education.length >= 20) {
                    setToast({ tone: 'error', message: 'You can add up to 20 education entries.' });
                    return;
                  }
                  void hapticSelection();
                  setEducation((current) => [...current, { college: '', degree: '' }]);
                }}
              />
            </View>
            <PrimaryButton label={saving ? 'Saving…' : 'Save'} loading={saving} onPress={() => void onSave()} />
          </>
        ) : null}
      </Screen>
      <BottomNav />
      <ProfessionalToast toast={toast} onHide={() => setToast(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pearl },
  content: { gap: 16, paddingBottom: 96 },
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  group: { gap: 8 },
  sectionTitle: { fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  link: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.plum },
});
