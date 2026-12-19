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

export default function ProfessionalPendingScreen() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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
      setError(status.error.message ?? 'Could not refresh your application status.');
      setLoading(false);
      return;
    }
    if (status.data.active === false) {
      await logoutProfessional();
      router.replace('/auth?role=professional');
      return;
    }
    if (status.data.application_status !== 'pending') {
      router.replace(professionalRouteForStatus(status.data.application_status, true));
      return;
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
      badge="Under review"
      title="Your application is being reviewed"
      lead="New professional profiles stay pending until an admin accepts them"
      footer={
        <SecondaryButton label="Sign out" onPress={() => void onLogout()} />
      }
    >
      {loading ? <ActivityIndicator color={brand.plum} /> : null}
      {error ? <AuthNotice tone="error" message={error} action={{ label: 'Try again', onPress: () => void load() }} /> : null}
      {!loading && !error ? (
        <>
          <View style={styles.panel}>
            <View style={styles.iconWrap}>
              <Ionicons name="time-outline" size={22} color={brand.plum} />
            </View>
            <Text style={styles.panelTitle}>No dashboard access yet</Text>
            <Text style={styles.panelBody}>
              Bookings, earnings and the live dashboard unlock only after your application is accepted.
            </Text>
          </View>
          <View style={styles.docs}>
            <Text style={styles.docsTitle}>Submitted documents</Text>
            <ApplicationDocuments documents={documents} />
          </View>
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
    borderColor: brand.divider,
    backgroundColor: brand.plumSoft,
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
