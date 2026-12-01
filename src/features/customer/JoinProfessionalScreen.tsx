import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { FRONTEND_ONLY } from '@/constants/frontendOnly';
import { openWebsitePath } from '@/services/website/openWebsite';
import { BRAND_ASSETS } from '@/constants/brandAssets';
import { CustomerPage, Heading, Subtitle, TealButton } from '@/features/customer/ui';
import { brand, customer, customerFonts } from '@/theme';

const ROLES = [
  ['Wellness coach', 'flower-outline'],
  ['Tarot reader', 'sparkles-outline'],
  ['Life coach', 'leaf-outline'],
  ['Mindfulness expert', 'body-outline'],
  ['Therapist / counsellor', 'medkit-outline'],
  ['Other experts', 'ellipsis-horizontal'],
] as const;

const STEPS = [
  ['1. Apply', 'Fill in your profile and expertise details', 'document-text-outline'],
  ['2. Verify', 'We review and verify your credentials', 'shield-checkmark-outline'],
  ['3. Get approved', 'Create your profile and set your availability', 'calendar-outline'],
  ['4. Start guiding', 'Go live and connect with users', 'people-outline'],
] as const;

export function JoinProfessionalScreen() {
  const [guidelines, setGuidelines] = useState(false);
  return (
    <CustomerPage
      onBack={() => router.back()}
      footer={
        <View style={styles.footer}>
          <TealButton
            label={FRONTEND_ONLY ? 'Preview application' : 'Apply on website'}
            icon="person-add-outline"
            onPress={() => {
              if (FRONTEND_ONLY) {
                router.push('/professional/register');
                return;
              }
              void openWebsitePath('professionalRegister', {
                title: 'Apply as a professional',
                message:
                  'Registration, OTP, documents, and admin approval are on the YuktiOne website. The app does not submit or auto-approve applications.',
              });
            }}
          />
          <Text style={styles.footerNote}>
            Have questions?{' '}
            <Text
              style={styles.link}
              onPress={() =>
                void openWebsitePath('home', {
                  title: 'Contact support',
                  message:
                    'Opens the YuktiOne website. A dedicated support inbox is not configured in the app.',
                })
              }
            >
              Contact support
            </Text>
          </Text>
          <Pressable onPress={() => router.push('/professional/login')} hitSlop={8}>
            <Text style={styles.footerNote}>Already registered? Sign in</Text>
          </Pressable>
        </View>
      }
    >
      <Image
        source={BRAND_ASSETS.professionalLaptop}
        style={styles.hero}
        resizeMode="contain"
        accessibilityLabel="A professional working on a laptop"
      />
      <Heading>Join as a professional</Heading>
      <Subtitle>Share your expertise and guide people with YuktiOne</Subtitle>

      <View style={styles.benefits}>
        {[
          ['Build your client base', 'people-outline'],
          ['Flexible schedule', 'calendar-outline'],
          ['Earn confidently', 'cash-outline'],
          ['Create real impact', 'heart-outline'],
        ].map(([label, icon]) => (
          <View key={label} style={styles.benefit}>
            <Ionicons name={icon as 'people-outline'} size={16} color={brand.plum} />
            <Text style={styles.benefitText}>{label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.rowBetween}>
        <Text style={styles.section}>Who can apply</Text>
        <Pressable onPress={() => setGuidelines((value) => !value)} hitSlop={8}>
          <Text style={styles.link}>{guidelines ? 'Hide guidelines' : 'View guidelines'}</Text>
        </Pressable>
      </View>

      <View style={styles.grid}>
        {ROLES.map(([label, icon]) => (
          <View key={label} style={styles.role}>
            <Ionicons name={icon} size={18} color={brand.plum} />
            <Text style={styles.roleText}>{label}</Text>
          </View>
        ))}
      </View>

      {guidelines ? (
        <Text style={styles.body}>
          Share accurate credentials, a short bio, and the services you can offer. Applications are
          reviewed by the existing professional registration flow. Approval is not instant.
        </Text>
      ) : null}

      <Text style={styles.section}>Why join YuktiOne</Text>
      {[
        'Reach a growing, like-minded community',
        'Manage sessions, bookings and clients easily',
        'Get secure payments and transparent earnings',
        'Be part of a trusted wellness platform',
      ].map((item) => (
        <View key={item} style={styles.bulletRow}>
          <Ionicons name="checkmark" size={14} color={brand.plum} />
          <Text style={styles.body}>{item}</Text>
        </View>
      ))}

      <Text style={styles.section}>How it works</Text>
      <View style={styles.steps}>
        {STEPS.map(([title, detail, icon]) => (
          <View key={title} style={styles.step}>
            <Ionicons name={icon} size={18} color={brand.plum} />
            <Text style={styles.roleText}>{title}</Text>
            <Text style={styles.detail}>{detail}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.body}>
        {FRONTEND_ONLY
          ? 'Preview builds can walk through the in-app registration UI without submitting.'
          : 'Production builds open the website registration flow. Dashboard access requires admin acceptance.'}
      </Text>
    </CustomerPage>
  );
}

const styles = StyleSheet.create({
  hero: {
    width: '100%',
    height: 180,
    borderRadius: 16,
    backgroundColor: brand.heroCream,
  },
  benefits: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  benefit: {
    width: '48%',
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    backgroundColor: customer.white,
    borderRadius: 12,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  benefitText: { flex: 1, fontFamily: customerFonts.medium, fontSize: 12.5, color: customer.navy },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  section: { fontFamily: customerFonts.semibold, fontSize: 17, color: customer.navy },
  link: { color: brand.plum, fontFamily: customerFonts.semibold, fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  role: {
    width: '31%',
    flexGrow: 1,
    backgroundColor: brand.plumSoft,
    borderRadius: 12,
    padding: 12,
    gap: 6,
    minHeight: 80,
  },
  roleText: { fontFamily: customerFonts.semibold, fontSize: 12, color: customer.navy },
  body: { flex: 1, fontFamily: customerFonts.regular, fontSize: 14, color: customer.body, lineHeight: 20 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  step: {
    width: '48%',
    backgroundColor: customer.white,
    borderRadius: 12,
    padding: 12,
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  detail: { fontFamily: customerFonts.regular, fontSize: 11.5, color: customer.body, lineHeight: 16 },
  footer: { gap: 8 },
  footerNote: {
    textAlign: 'center',
    fontFamily: customerFonts.regular,
    color: customer.body,
    fontSize: 13,
  },
});
