import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { InfoBanner } from '@/components/common/InfoBanner';
import { OptionChips } from '@/components/common/OptionChips';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import {
  createProfessionalService,
  fetchProfessionalService,
  fetchProfessionalServiceOptions,
  fetchProfessionalSubServices,
  updateProfessionalService,
  type ProfessionalServiceOptions,
} from '@/services/api/professionalServices';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalServiceFormScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = params.id && /^\d+$/.test(params.id) ? Number(params.id) : null;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [options, setOptions] = useState<ProfessionalServiceOptions | null>(null);
  const [serviceId, setServiceId] = useState('');
  const [subServices, setSubServices] = useState<{ id: number; name: string }[]>([]);
  const [selectedSubs, setSelectedSubs] = useState<number[]>([]);
  const [tags, setTags] = useState('');
  const [requirements, setRequirements] = useState('');
  const [online, setOnline] = useState(true);
  const [currentName, setCurrentName] = useState('');
  const [toast, setToast] = useState<ProfessionalToastState>(null);

  const loadSubs = useCallback(async (offeringId: number) => {
    const result = await fetchProfessionalSubServices(offeringId);
    if (!result.ok) {
      setSubServices([]);
      setToast({ tone: 'error', message: result.error.message ?? 'Could not load sub-services.' });
      return;
    }
    setSubServices(result.data.sub_services);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const session = await requireAcceptedProfessionalSession();
      if (!session.ok) {
        if (!session.redirected) setError(session.message);
        return;
      }
      const optionResult = await fetchProfessionalServiceOptions();
      if (!optionResult.ok) {
        setError(optionResult.error.message ?? 'Could not load service options.');
        return;
      }
      setOptions(optionResult.data);

      if (editingId) {
        const current = await fetchProfessionalService(editingId);
        if (!current.ok) {
          setError(current.error.message ?? 'Could not load this service.');
          return;
        }
        const offeringId = current.data.service.service_id;
        setCurrentName(current.data.service.service_name ?? '');
        if (offeringId) {
          setServiceId(String(offeringId));
          await loadSubs(offeringId);
        }
        setSelectedSubs(current.data.service.sub_services.map((item) => item.id));
        setTags(current.data.service.tags ?? '');
        setRequirements(current.data.service.requirements ?? '');
        setOnline((current.data.service.features ?? []).includes('online') || current.data.service.features.length === 0);
        return;
      }

      if (!optionResult.data.can_create) {
        setError(optionResult.data.block_reason ?? 'You can only add one service.');
        return;
      }
      const initial = optionResult.data.matching_service_id ?? optionResult.data.consultation_offerings[0]?.id;
      if (initial) {
        setServiceId(String(initial));
        await loadSubs(initial);
      }
    } finally {
      setLoading(false);
    }
  }, [editingId, loadSubs]);

  useEffect(() => {
    void load();
  }, [load]);

  const offeringOptions = useMemo(
    () => (options?.consultation_offerings ?? []).map((item) => ({ label: item.name, value: String(item.id) })),
    [options],
  );
  const categoryName = options?.expert_categories.find((item) => item.id === options.expert_category_id)?.name;

  const toggleSub = (id: number) => {
    setSelectedSubs((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 2) {
        setToast({ tone: 'error', message: 'You can select up to two sub-services.' });
        return current;
      }
      return [...current, id];
    });
  };

  const onSave = async () => {
    if (!serviceId) {
      setToast({ tone: 'error', message: 'Select a service category.' });
      return;
    }
    setSaving(true);
    const input = {
      serviceId: Number(serviceId),
      serviceDuration: 60,
      features: online ? ['online'] : [],
      serviceTags: tags,
      serviceRequirements: requirements,
      subServices: selectedSubs,
    };
    const result = editingId ? await updateProfessionalService(editingId, input) : await createProfessionalService(input);
    setSaving(false);
    if (!result.ok) {
      const first = result.error.errors ? Object.values(result.error.errors)[0]?.[0] : null;
      setToast({ tone: 'error', message: first ?? result.error.message ?? 'Could not save this service.' });
      return;
    }
    setToast({ tone: 'success', message: result.data.message ?? 'Service saved.' });
    router.replace('/professional/services');
  };

  return (
    <View style={styles.root}>
      <Screen scroll padded contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader
          title={editingId ? 'Edit service' : 'Add service'}
          subtitle="Professional"
          showBack
          onBack={() => goBackProfessional('/professional/services')}
        />

        {loading ? <LoadingSkeleton height={220} borderRadius={16} /> : null}
        {error && !loading ? (
          <EmptyState title="Could not open service form" description={error} actionLabel="Back to services" onAction={() => router.replace('/professional/services')} tone="alert" />
        ) : null}

        {!loading && !error && options ? (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Service details</Text>
              <Text style={styles.help}>Your category is limited to the specialization on your registration.</Text>
              {categoryName ? <Text style={styles.meta}>Expert category: {categoryName}</Text> : null}
              {options.specialization ? <Text style={styles.meta}>Specialization: {options.specialization}</Text> : null}
              {editingId ? (
                <>
                  <Text style={styles.meta}>Current category: {currentName || 'Service'}</Text>
                  <InfoBanner tone="info" title="Category locked" message="The service category cannot be changed after creation." />
                </>
              ) : (
                <OptionChips
                  label="Service category"
                  options={offeringOptions}
                  value={serviceId}
                  onChange={(value) => {
                    setServiceId(value);
                    setSelectedSubs([]);
                    void loadSubs(Number(value));
                  }}
                />
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Sub-services</Text>
              <Text style={styles.help}>Optionally select up to two sub-services within your category.</Text>
              {subServices.length === 0 ? <Text style={styles.meta}>No sub-services available for this category.</Text> : null}
              {subServices.map((item) => {
                const selected = selectedSubs.includes(item.id);
                return (
                  <Pressable
                    key={item.id}
                    style={[styles.subRow, selected && styles.subRowSelected]}
                    onPress={() => {
                      void hapticSelection();
                      toggleSub(item.id);
                    }}
                  >
                    <Text style={styles.subLabel}>{item.name}</Text>
                    <Text style={styles.meta}>{selected ? 'Selected' : 'Select'}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Additional information</Text>
              <Pressable
                style={[styles.subRow, online && styles.subRowSelected]}
                onPress={() => {
                  void hapticSelection();
                  setOnline((current) => !current);
                }}
              >
                <Text style={styles.subLabel}>Online Sessions</Text>
                <Text style={styles.meta}>{online ? 'Selected' : 'Select'}</Text>
              </Pressable>
              <FormInput label="Tags" value={tags} onChangeText={setTags} hint="Example: coaching, business, career" />
              <FormInput label="Client requirements" value={requirements} onChangeText={setRequirements} multiline />
            </View>

            <PrimaryButton label={saving ? 'Saving…' : 'Save service'} loading={saving} onPress={() => void onSave()} />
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
  sectionTitle: { fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  help: { fontFamily: customerFonts.regular, fontSize: 13, lineHeight: 18, color: brand.grey },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  subRow: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  subRowSelected: { borderColor: brand.plum, backgroundColor: brand.plumSoft },
  subLabel: { flex: 1, fontFamily: customerFonts.medium, fontSize: 14, color: brand.ink },
});
