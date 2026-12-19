import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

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
  createProfessionalRates,
  fetchProfessionalRate,
  fetchProfessionalRates,
  fetchUsedRateCombinations,
  updateProfessionalRate,
  type ProfessionalRateService,
  type RateCombination,
  type RateSessionType,
} from '@/services/api/professionalRates';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

type DraftPlan = {
  key: string;
  session_type: string;
  sub_service_id: number | null;
  num_sessions: string;
  rate_per_session: string;
};

const SESSION_TYPES: RateSessionType[] = ['One Time', 'Monthly', 'Quarterly', 'Free Hand'];

function newPlan(subServiceId: number | null): DraftPlan {
  return {
    key: `${subServiceId ?? 'service'}-${Date.now()}-${Math.random()}`,
    session_type: '',
    sub_service_id: subServiceId,
    num_sessions: '1',
    rate_per_session: '0',
  };
}

export default function ProfessionalRateFormScreen() {
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = params.id && /^\d+$/.test(params.id) ? Number(params.id) : null;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [service, setService] = useState<ProfessionalRateService | null>(null);
  const [used, setUsed] = useState<RateCombination[]>([]);
  const [plans, setPlans] = useState<DraftPlan[]>([]);
  const [sessionType, setSessionType] = useState('');
  const [numSessions, setNumSessions] = useState('1');
  const [ratePerSession, setRatePerSession] = useState('0');
  const [features, setFeatures] = useState<string[]>(['']);
  const [lockedSubService, setLockedSubService] = useState<string>('Main service');
  const [editingSubServiceId, setEditingSubServiceId] = useState<number | null>(null);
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

      if (editingId) {
        const current = await fetchProfessionalRate(editingId);
        if (!current.ok) {
          setError(current.error.message ?? 'Could not load this rate.');
          return;
        }
        setSessionType(current.data.rate.session_type);
        setNumSessions(String(current.data.rate.num_sessions));
        setRatePerSession(String(current.data.rate.rate_per_session));
        setFeatures(current.data.rate.features.length ? current.data.rate.features : ['']);
        setLockedSubService(current.data.rate.sub_service_name ?? current.data.rate.service_name ?? 'Main service');
        setEditingSubServiceId(current.data.rate.sub_service_id ?? null);
        const list = await fetchProfessionalRates();
        if (list.ok && current.data.rate.professional_service_id) {
          const usedResult = await fetchUsedRateCombinations(current.data.rate.professional_service_id);
          if (usedResult.ok) setUsed(usedResult.data.rates);
        } else if (list.ok) {
          setUsed(list.data.rates.map((rate) => ({ session_type: rate.session_type, sub_service_id: rate.sub_service_id ?? null })));
        }
        return;
      }

      const list = await fetchProfessionalRates();
      if (!list.ok) {
        setError(list.error.message ?? 'Could not load rate options.');
        return;
      }
      if (!list.data.can_create || !list.data.services[0]) {
        setError('Please create a service first before setting up rate packages.');
        return;
      }
      const currentService = list.data.services[0];
      setService(currentService);
      const usedResult = await fetchUsedRateCombinations(currentService.id);
      if (usedResult.ok) setUsed(usedResult.data.rates);
      setPlans([newPlan(null), ...currentService.sub_services.map((sub) => newPlan(sub.id))]);
    } finally {
      setLoading(false);
    }
  }, [editingId]);

  useEffect(() => {
    void load();
  }, [load]);

  const finalRate = useMemo(() => {
    const sessions = Number(numSessions);
    const rate = Number(ratePerSession);
    if (!Number.isFinite(sessions) || !Number.isFinite(rate)) return 0;
    return sessions * rate;
  }, [numSessions, ratePerSession]);

  const usedTypesFor = (subServiceId: number | null, currentType?: string) =>
    used
      .filter((item) => (item.sub_service_id ?? null) === subServiceId && item.session_type !== currentType)
      .map((item) => item.session_type);

  const onSave = async () => {
    if (editingId) {
      const sessions = Number(numSessions);
      const rate = Number(ratePerSession);
      if (!sessionType || !Number.isInteger(sessions) || sessions < 1 || !Number.isFinite(rate) || rate < 0) {
        setToast({ tone: 'error', message: 'Enter a valid session type, session count and rate.' });
        return;
      }
      if (sessions * rate > 999999.99) {
        setToast({ tone: 'error', message: 'The final rate cannot exceed ₹999,999.99.' });
        return;
      }
      setSaving(true);
      const result = await updateProfessionalRate(editingId, {
        session_type: sessionType,
        num_sessions: sessions,
        rate_per_session: rate,
        features: features.map((item) => item.trim()).filter(Boolean),
      });
      setSaving(false);
      if (!result.ok) {
        const first = result.error.errors ? Object.values(result.error.errors)[0]?.[0] : null;
        setToast({ tone: 'error', message: first ?? result.error.message ?? 'Could not save this rate.' });
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ['v1', 'experts'] });
      setToast({ tone: 'success', message: result.data.message ?? 'Rate updated successfully.' });
      router.replace('/professional/rates');
      return;
    }

    if (!service) return;
    const complete = plans.filter((plan) => plan.session_type);
    if (complete.length === 0) {
      setToast({ tone: 'error', message: 'Please fill in at least one complete rate with session type selected.' });
      return;
    }

    const hasMain = complete.some((plan) => plan.sub_service_id === null);
    const hasSub = complete.some((plan) => plan.sub_service_id !== null);
    if (service.sub_services.length > 0 && hasMain && !hasSub) {
      const proceed = await confirmSkip('You skipped the sub-service add rate. Do you want to continue saving only main service rates?');
      if (!proceed) return;
    }
    if (service.sub_services.length > 0 && !hasMain && hasSub) {
      const proceed = await confirmSkip('You skipped the main service add rate. Do you want to continue saving only sub-service rates?');
      if (!proceed) return;
    }

    const payload = [];
    const seen = new Set<string>();
    for (const plan of complete) {
      const sessions = Number(plan.num_sessions);
      const rate = Number(plan.rate_per_session);
      if (!Number.isInteger(sessions) || sessions < 1 || !Number.isFinite(rate) || rate < 0) {
        setToast({ tone: 'error', message: 'Enter a valid session count and rate for every selected plan.' });
        return;
      }
      if (sessions * rate > 999999.99) {
        setToast({ tone: 'error', message: 'The final rate cannot exceed ₹999,999.99.' });
        return;
      }
      const key = `${plan.session_type}|${plan.sub_service_id ?? 'null'}`;
      if (seen.has(key)) {
        setToast({ tone: 'error', message: 'Duplicate session types with the same sub-service are not allowed.' });
        return;
      }
      seen.add(key);
      payload.push({
        session_type: plan.session_type,
        sub_service_id: plan.sub_service_id,
        num_sessions: sessions,
        rate_per_session: rate,
        final_rate: sessions * rate,
      });
    }

    setSaving(true);
    const result = await createProfessionalRates(service.id, payload);
    setSaving(false);
    if (!result.ok) {
      const first = result.error.errors ? Object.values(result.error.errors)[0]?.[0] : null;
      setToast({ tone: 'error', message: first ?? result.error.message ?? 'Could not save these rates.' });
      return;
    }
    void queryClient.invalidateQueries({ queryKey: ['v1', 'experts'] });
    setToast({ tone: 'success', message: result.data.message ?? 'Rates added successfully.' });
    router.replace('/professional/rates');
  };

  return (
    <View style={styles.root}>
      <Screen scroll padded contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader
          title={editingId ? 'Edit rate' : 'Add rates'}
          subtitle="Professional"
          showBack
          onBack={() => goBackProfessional('/professional/rates')}
        />

        {loading ? <LoadingSkeleton height={220} borderRadius={16} /> : null}
        {error && !loading ? (
          <EmptyState title="Could not open rate form" description={error} actionLabel="Back to rates" onAction={() => router.replace('/professional/rates')} tone="alert" />
        ) : null}

        {!loading && !error && editingId ? (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Package details</Text>
              <InfoBanner tone="info" title="Service locked" message={`${lockedSubService}. The linked service cannot be changed while editing.`} />
              <OptionChips
                label="Session type"
                options={SESSION_TYPES.map((type) => ({
                  label: usedTypesFor(editingSubServiceId, sessionType).includes(type) ? `${type} · already added` : type,
                  value: type,
                }))}
                value={sessionType}
                onChange={(value) => {
                  if (usedTypesFor(editingSubServiceId, sessionType).includes(value)) {
                    setToast({ tone: 'error', message: 'That session type is already added for this service.' });
                    return;
                  }
                  setSessionType(value);
                }}
              />
              <FormInput label="Number of sessions" value={numSessions} onChangeText={setNumSessions} keyboardType="number-pad" />
              <FormInput label="Rate per session (₹)" value={ratePerSession} onChangeText={setRatePerSession} keyboardType="decimal-pad" />
              <Text style={styles.meta}>Final rate: ₹{finalRate.toFixed(2)}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Package features</Text>
              {features.map((feature, index) => (
                <FormInput
                  key={`feature-${index}`}
                  label={`Feature ${index + 1}`}
                  value={feature}
                  onChangeText={(value) => setFeatures((current) => current.map((item, itemIndex) => (itemIndex === index ? value : item)))}
                />
              ))}
              <Pressable
                onPress={() => {
                  void hapticSelection();
                  setFeatures((current) => [...current, '']);
                }}
              >
                <Text style={styles.link}>Add feature</Text>
              </Pressable>
            </View>
            <PrimaryButton label={saving ? 'Saving…' : 'Save rate'} loading={saving} onPress={() => void onSave()} />
          </>
        ) : null}

        {!loading && !error && !editingId && service ? (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{service.name ?? 'Your service'}</Text>
              <Text style={styles.help}>All rate plans attach to the primary service linked to your professional profile.</Text>
            </View>
            {renderPlanGroup('Service level rates', null, service.name ?? 'Main service')}
            {service.sub_services.map((sub) => renderPlanGroup(`${sub.name} rates`, sub.id, sub.name))}
            <PrimaryButton label={saving ? 'Saving…' : 'Save rates'} loading={saving} onPress={() => void onSave()} />
          </>
        ) : null}
      </Screen>
      <BottomNav />
      <ProfessionalToast toast={toast} onHide={() => setToast(null)} />
    </View>
  );

  function renderPlanGroup(title: string, subServiceId: number | null, label: string) {
    const group = plans.filter((plan) => plan.sub_service_id === subServiceId);
    return (
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.help}>{label}</Text>
        {group.map((plan) => {
          const blocked = usedTypesFor(subServiceId);
          const sessions = Number(plan.num_sessions);
          const rate = Number(plan.rate_per_session);
          const total = Number.isFinite(sessions) && Number.isFinite(rate) ? sessions * rate : 0;
          return (
            <View key={plan.key} style={styles.plan}>
              <OptionChips
                label="Session type"
                options={SESSION_TYPES.map((type) => ({
                  label: blocked.includes(type) ? `${type} · already added` : type,
                  value: type,
                }))}
                value={plan.session_type}
                onChange={(value) => {
                  if (blocked.includes(value)) {
                    setToast({ tone: 'error', message: 'That session type is already added for this service.' });
                    return;
                  }
                  setPlans((current) => current.map((item) => (item.key === plan.key ? { ...item, session_type: value } : item)));
                }}
              />
              <FormInput
                label="Number of sessions"
                value={plan.num_sessions}
                onChangeText={(value) => setPlans((current) => current.map((item) => (item.key === plan.key ? { ...item, num_sessions: value } : item)))}
                keyboardType="number-pad"
              />
              <FormInput
                label="Rate per session (₹)"
                value={plan.rate_per_session}
                onChangeText={(value) => setPlans((current) => current.map((item) => (item.key === plan.key ? { ...item, rate_per_session: value } : item)))}
                keyboardType="decimal-pad"
              />
              <Text style={styles.meta}>Final rate: ₹{total.toFixed(2)}</Text>
              <Pressable onPress={() => setPlans((current) => current.filter((item) => item.key !== plan.key))}>
                <Text style={styles.link}>Remove plan</Text>
              </Pressable>
            </View>
          );
        })}
        <Pressable
          onPress={() => {
            void hapticSelection();
            setPlans((current) => [...current, newPlan(subServiceId)]);
          }}
        >
          <Text style={styles.link}>Add another plan</Text>
        </Pressable>
      </View>
    );
  }
}

function confirmSkip(message: string) {
  return new Promise<boolean>((resolve) => {
    Alert.alert('Continue?', message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Continue', onPress: () => resolve(true) },
    ]);
  });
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
  plan: { gap: 10, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: brand.divider },
  sectionTitle: { fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  help: { fontFamily: customerFonts.regular, fontSize: 13, lineHeight: 18, color: brand.grey },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  link: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.plum },
});
