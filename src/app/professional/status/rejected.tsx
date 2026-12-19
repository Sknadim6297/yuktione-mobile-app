import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { AuthShell, PrimaryButton, SecondaryButton } from '@/components/brand';
import { AuthNotice } from '@/features/auth/AuthParts';
import { ApplicationDocuments } from '@/features/professional/application/ApplicationDocuments';
import { professionalRouteForStatus } from '@/features/professional/session';
import {
  fetchApplicationStatus,
  fetchProfessionalMe,
  logoutProfessional,
} from '@/services/api/professionalAuth';
import {
  fetchProfessionalApplication,
  type ApplicationDocument,
} from '@/services/api/professionalRegistration';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalRejectedScreen() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState('No rejection reason was provided. Please review your details and documents, then resubmit.');
  const [documents, setDocuments] = useState<ApplicationDocument[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const me = await fetchProfessionalMe();
    if (!me.ok) {
      router.replace('/auth?role=professional');
      return;
    }
    const status = await fetchApplicationStatus();
    if (!status.ok) {
      setError(status.error.message ?? 'Could not load your application status.');
      setLoading(false);
      return;
    }
    if (status.data.application_status !== 'rejected') {
      router.replace(professionalRouteForStatus(status.data.application_status, status.data.active !== false));
      return;
    }
    if (status.data.rejection_reason?.trim()) {
      setReason(status.data.rejection_reason.trim());
    }
    const application = await fetchProfessionalApplication();
    setDocuments(application.ok ? application.data.documents : status.data.documents ?? []);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const onLogout = async () => {
    await logoutProfessional();
    router.replace('/auth?role=professional');
  };

  return (
    <AuthShell
      badge="Needs updates"
      title="Your application needs updates"
      lead="Review the rejection feedback, then resubmit the corrected details and documents."
      footer={<SecondaryButton label="Sign out" onPress={() => void onLogout()} />}
    >
      {loading ? <ActivityIndicator color={brand.plum} /> : null}
      {error ? <AuthNotice tone="error" message={error} action={{ label: 'Try again', onPress: () => void load() }} /> : null}
      {!loading && !error ? (
        <>
          <View style={styles.panel}>
            <View style={styles.iconWrap}>
              <Ionicons name="document-text-outline" size={22} color="#C4314B" />
            </View>
            <Text style={styles.panelTitle}>Rejection reason</Text>
            <Text style={styles.panelBody}>{reason}</Text>
          </View>
          <View style={styles.docs}>
            <Text style={styles.docsTitle}>Documents on file</Text>
            <ApplicationDocuments documents={documents} />
          </View>
          <PrimaryButton
            label="Update and resubmit"
            icon="create-outline"
            onPress={() => router.push('/professional/status/resubmit' as never)}
          />
        </>
      ) : null}
      <PrimaryButton label="Refresh status" icon="refresh-outline" onPress={() => void load()} />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#F0D0D4',
    backgroundColor: '#FFF7F8',
    padding: 16,
    gap: 8,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: brand.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelTitle: {
    fontFamily: customerFonts.semibold,
    fontSize: 15,
    color: brand.ink,
  },
  panelBody: {
    fontFamily: customerFonts.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: brand.grey,
  },
  docs: { gap: 8 },
  docsTitle: {
    fontFamily: customerFonts.semibold,
    fontSize: 14,
    color: brand.ink,
  },
});
