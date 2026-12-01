import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AuthShell, PrimaryButton, SecondaryButton } from '@/components/brand';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalPendingScreen() {
  return (
    <AuthShell
      badge="Under review"
      title="Your application is being reviewed"
      lead="New professional profiles stay pending until an admin accepts them"
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/professional/join'))}
      footer={
        <SecondaryButton
          label="Back to join"
          onPress={() => router.replace('/professional/join')}
        />
      }
    >
      <View style={styles.panel}>
        <View style={styles.iconWrap}>
          <Ionicons name="time-outline" size={22} color={brand.plum} />
        </View>
        <Text style={styles.panelTitle}>No dashboard access yet</Text>
        <Text style={styles.panelBody}>
          Bookings, earnings and the live dashboard unlock only after your application is accepted.
        </Text>
      </View>

      <PrimaryButton
        label="Sign in again"
        icon="log-in-outline"
        onPress={() => router.replace('/professional/login')}
      />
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
});
