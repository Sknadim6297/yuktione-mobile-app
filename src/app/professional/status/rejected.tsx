import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AuthShell, PrimaryButton, SecondaryButton } from '@/components/brand';
import { openWebsitePath } from '@/services/website/openWebsite';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalRejectedScreen() {
  return (
    <AuthShell
      badge="Needs updates"
      title="Your application needs updates"
      lead="Review the reason on the website, update your details and resubmit"
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/professional/login'))}
      footer={
        <SecondaryButton
          label="View pending status"
          onPress={() => router.replace('/professional/status/pending')}
        />
      }
    >
      <View style={styles.panel}>
        <View style={styles.iconWrap}>
          <Ionicons name="document-text-outline" size={22} color="#C4314B" />
        </View>
        <Text style={styles.panelTitle}>Rejection reason</Text>
        <Text style={styles.panelBody}>
          Reasons come from the server when available. No invented reason is shown here.
        </Text>
      </View>

      <View style={styles.note}>
        <Ionicons name="information-circle-outline" size={18} color={brand.plum} />
        <Text style={styles.noteText}>
          Resubmission accepts updated profile fields and documents on the website, then returns status to pending.
        </Text>
      </View>

      <PrimaryButton
        label="Open website to resubmit"
        icon="open-outline"
        iconPosition="end"
        onPress={() =>
          void openWebsitePath('professionalRegister', {
            title: 'Resubmit application',
            message:
              'Mobile resubmit APIs are not ready. Open the website registration flow to update profile details and documents.',
          })
        }
      />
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
  note: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
    backgroundColor: brand.pearl,
    padding: 12,
  },
  noteText: {
    flex: 1,
    fontFamily: customerFonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: brand.grey,
  },
});
