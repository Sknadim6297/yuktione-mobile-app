import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { InfoBanner } from '@/components/common/InfoBanner';
import { OptionChips } from '@/components/common/OptionChips';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { resolveProfessionalMediaUrl } from '@/features/professional/dashboard/media';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import { GST_STATE_OPTIONS } from '@/features/professional/constants';
import { ApplicationDocuments } from '@/features/professional/application/ApplicationDocuments';
import { pickDocumentUpload, pickGalleryUploads, pickImageUpload, type PickedUpload } from '@/features/professional/setup/uploads';
import { UploadField } from '@/features/professional/setup/UploadField';
import {
  fetchProfessionalOwnerProfile,
  updateProfessionalOwnerProfile,
  type ProfessionalOwnerProfile,
  type ProfessionalProfileResponse,
} from '@/services/api/professionalProfile';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

type FormState = {
  name: string;
  email: string;
  phone: string;
  specialization: string;
  experience: string;
  startingPrice: string;
  address: string;
  education: string;
  comments: string;
  bio: string;
  gst_number: string;
  gst_address: string;
  state_code: string;
  state_name: string;
  account_holder_name: string;
  bank_name: string;
  account_number: string;
  ifsc_code: string;
  account_type: string;
  bank_branch: string;
};

const EMPTY_FORM: FormState = {
  name: '',
  email: '',
  phone: '',
  specialization: '',
  experience: '',
  startingPrice: '',
  address: '',
  education: '',
  comments: '',
  bio: '',
  gst_number: '',
  gst_address: '',
  state_code: '',
  state_name: '',
  account_holder_name: '',
  bank_name: '',
  account_number: '',
  ifsc_code: '',
  account_type: '',
  bank_branch: '',
};

function formFromProfile(data: ProfessionalProfileResponse): FormState {
  const profile = data.profile;
  return {
    name: data.professional.name ?? profile?.name ?? '',
    email: data.professional.email ?? profile?.email ?? '',
    phone: profile?.phone ?? data.professional.phone ?? '',
    specialization: profile?.specialization ?? '',
    experience: profile?.experience ?? '',
    startingPrice: profile?.starting_price ?? '',
    address: profile?.address ?? '',
    education: profile?.education ?? '',
    comments: profile?.comments ?? '',
    bio: profile?.bio ?? '',
    gst_number: profile?.gst_number ?? '',
    gst_address: profile?.gst_address ?? '',
    state_code: profile?.state_code ?? '',
    state_name: profile?.state_name ?? '',
    account_holder_name: profile?.account_holder_name ?? '',
    bank_name: profile?.bank_name ?? '',
    account_number: profile?.account_number ?? '',
    ifsc_code: profile?.ifsc_code ?? '',
    account_type: profile?.account_type ?? '',
    bank_branch: profile?.bank_branch ?? '',
  };
}

function firstError(errors?: Record<string, string[]>): string | null {
  if (!errors) return null;
  const first = Object.values(errors)[0]?.[0];
  return first ?? null;
}

export default function ProfessionalProfileScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<ProfessionalProfileResponse | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [photo, setPhoto] = useState<PickedUpload | null>(null);
  const [galleryAdds, setGalleryAdds] = useState<PickedUpload[]>([]);
  const [deletedImages, setDeletedImages] = useState<string[]>([]);
  const [qualification, setQualification] = useState<PickedUpload | null>(null);
  const [idProof, setIdProof] = useState<PickedUpload | null>(null);
  const [gstCertificate, setGstCertificate] = useState<PickedUpload | null>(null);
  const [bankDocument, setBankDocument] = useState<PickedUpload | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<ProfessionalToastState>(null);

  const applyPayload = (data: ProfessionalProfileResponse) => {
    setPayload(data);
    setForm(formFromProfile(data));
    setPhoto(null);
    setGalleryAdds([]);
    setDeletedImages([]);
    setQualification(null);
    setIdProof(null);
    setGstCertificate(null);
    setBankDocument(null);
    setFieldErrors({});
  };

  const load = useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
    if (mode === 'refresh') setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const session = await requireAcceptedProfessionalSession();
      if (!session.ok) {
        if (!session.redirected) setError(session.message);
        return;
      }
      const result = await fetchProfessionalOwnerProfile();
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        setError(result.error.message ?? 'Could not load your profile.');
        return;
      }
      applyPayload(result.data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load('initial');
    }, [load]),
  );

  const setField = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const gallery = useMemo(() => {
    const items = payload?.profile?.gallery ?? [];
    return items.filter((item) => !deletedImages.includes(item.path));
  }, [payload, deletedImages]);

  const photoUrl = photo?.uri ?? resolveProfessionalMediaUrl(payload?.profile?.photo_url);

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Name is required.';
    if (!form.email.trim()) next.email = 'Email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (form.startingPrice.trim() && !/^(\d+(\.\d{1,2})?(-\d+(\.\d{1,2})?)?)$/.test(form.startingPrice.trim())) {
      next.startingPrice = 'Use a price like 1000 or 1000-2000.';
    }
    if (form.ifsc_code.trim() && form.ifsc_code.trim().length > 11) next.ifsc_code = 'IFSC code can be at most 11 characters.';
    if (form.gst_number.trim() && form.gst_number.trim().length > 15) next.gst_number = 'GST number can be at most 15 characters.';
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSave = async () => {
    if (!validate()) {
      setToast({ tone: 'error', message: 'Check the highlighted fields and try again.' });
      return;
    }
    setSaving(true);
    setProgress(0);
    const result = await updateProfessionalOwnerProfile(
      {
        ...form,
        photo,
        gallery: galleryAdds,
        deleted_images: deletedImages,
        qualificationDocument: qualification,
        idProofDocument: idProof,
        gst_certificate: gstCertificate,
        bank_document: bankDocument,
      },
      setProgress,
    );
    setSaving(false);
    if (!result.ok) {
      const message = firstError(result.error.errors) ?? result.error.message ?? 'Could not save your profile.';
      setToast({ tone: 'error', message });
      return;
    }
    applyPayload(result.data);
    setToast({ tone: 'success', message: result.data.message ?? 'Profile updated successfully!' });
  };

  return (
    <View style={styles.root}>
      <Screen
        scroll
        padded
        contentStyle={styles.content}
        edges={['top', 'left', 'right']}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh')} tintColor={brand.plum} colors={[brand.plum]} />
        }
      >
        <AppHeader
          title="Manage profile"
          subtitle="Professional"
          showBack
          onBack={() => goBackProfessional()}
        />

        {loading && !payload ? (
          <View style={styles.skeleton}>
            <LoadingSkeleton height={120} borderRadius={16} />
            <LoadingSkeleton height={180} borderRadius={16} />
          </View>
        ) : null}

        {error && !payload ? (
          <EmptyState title="Could not load profile" description={error} actionLabel="Try again" onAction={() => void load('initial')} tone="alert" />
        ) : null}

        {payload ? (
          <>
            <View style={styles.hero}>
              {photoUrl ? <Image source={{ uri: photoUrl }} style={styles.photo} contentFit="cover" /> : <View style={styles.photo} />}
              <View style={styles.heroCopy}>
                <Text style={styles.name}>{form.name || payload.professional.name}</Text>
                <Text style={styles.meta}>{payload.eligibility.publicly_visible ? 'Publicly visible' : payload.eligibility.preview_label ?? 'Not publicly visible'}</Text>
                <Pressable
                  onPress={() => {
                    void hapticSelection();
                    router.push('/professional/public-profile');
                  }}
                >
                  <Text style={styles.link}>Preview public profile</Text>
                </Pressable>
              </View>
            </View>

            <Section title="Profile photo">
              <Text style={styles.help}>Choose a photo, crop it to a square, then save. JPG or PNG, up to 5MB.</Text>
              <PrimaryButton
                label={photoUrl ? 'Replace and crop photo' : 'Upload and crop photo'}
                onPress={() => {
                  void pickImageUpload({ square: true }).then((file) => {
                    if (file) setPhoto(file);
                  });
                }}
              />
            </Section>

            <Section title="Gallery">
              <View style={styles.gallery}>
                {gallery.map((item) => (
                  <View key={item.path} style={styles.galleryItem}>
                    {item.url ? <Image source={{ uri: resolveProfessionalMediaUrl(item.url) ?? item.url }} style={styles.galleryImage} contentFit="cover" /> : null}
                    <Pressable
                      style={styles.galleryDelete}
                      onPress={() => setDeletedImages((current) => [...current, item.path])}
                    >
                      <Text style={styles.galleryDeleteText}>Remove</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
              <PrimaryButton
                label="Add gallery images"
                onPress={() => {
                  void pickGalleryUploads().then((files) => {
                    if (files.length) setGalleryAdds((current) => [...current, ...files].slice(0, 20));
                  });
                }}
              />
              {galleryAdds.length ? <Text style={styles.help}>{galleryAdds.length} new image(s) ready to upload.</Text> : null}
            </Section>

            <Section title="Personal information">
              <FormInput label="Name" value={form.name} onChangeText={(value) => setField('name', value)} error={fieldErrors.name} />
              <FormInput label="Email" value={form.email} onChangeText={(value) => setField('email', value)} error={fieldErrors.email} keyboardType="email-address" autoCapitalize="none" />
              <FormInput label="Phone" value={form.phone} onChangeText={(value) => setField('phone', value)} keyboardType="phone-pad" />
              <FormInput label="Address" value={form.address} onChangeText={(value) => setField('address', value)} multiline />
            </Section>

            <Section title="Professional information">
              <FormInput label="Specialization" value={form.specialization} onChangeText={(value) => setField('specialization', value)} />
              <FormInput label="Experience" value={form.experience} onChangeText={(value) => setField('experience', value)} />
              <FormInput label="Starting price" value={form.startingPrice} onChangeText={(value) => setField('startingPrice', value)} error={fieldErrors.startingPrice} hint="e.g. 1000 or 1000-2000" />
              <FormInput label="Education / qualifications" value={form.education} onChangeText={(value) => setField('education', value)} multiline />
              <FormInput label="Bio" value={form.bio} onChangeText={(value) => setField('bio', value)} multiline />
              <FormInput label="Additional comments" value={form.comments} onChangeText={(value) => setField('comments', value)} multiline />
            </Section>

            <Section title="GST details">
              <FormInput label="GST number" value={form.gst_number} onChangeText={(value) => setField('gst_number', value)} error={fieldErrors.gst_number} />
              <FormInput label="GST address" value={form.gst_address} onChangeText={(value) => setField('gst_address', value)} multiline />
              <OptionChips
                label="State"
                options={GST_STATE_OPTIONS.map((item) => ({ label: `${item.code} · ${item.name}`, value: item.code }))}
                value={form.state_code}
                onChange={(code) => {
                  const match = GST_STATE_OPTIONS.find((item) => item.code === code);
                  setForm((current) => ({ ...current, state_code: code, state_name: match?.name ?? '' }));
                }}
              />
              <UploadField
                label="GST certificate"
                hint="PDF, JPG or PNG, up to 5MB"
                file={gstCertificate}
                onPick={() => void pickDocumentUpload().then((file) => file && setGstCertificate(file))}
                onRemove={() => setGstCertificate(null)}
              />
            </Section>

            <Section title="Bank details">
              <FormInput label="Account holder name" value={form.account_holder_name} onChangeText={(value) => setField('account_holder_name', value)} />
              <FormInput label="Bank name" value={form.bank_name} onChangeText={(value) => setField('bank_name', value)} />
              <FormInput label="Account number" value={form.account_number} onChangeText={(value) => setField('account_number', value)} />
              <FormInput label="IFSC code" value={form.ifsc_code} onChangeText={(value) => setField('ifsc_code', value)} error={fieldErrors.ifsc_code} autoCapitalize="characters" />
              <OptionChips
                label="Account type"
                options={[
                  { label: 'Savings', value: 'savings' },
                  { label: 'Current', value: 'current' },
                ]}
                value={form.account_type}
                onChange={(value) => setField('account_type', value)}
              />
              <FormInput label="Branch" value={form.bank_branch} onChangeText={(value) => setField('bank_branch', value)} />
              <UploadField
                label="Bank account proof"
                hint="Cancelled cheque or passbook, PDF/JPG/PNG, up to 10MB"
                file={bankDocument}
                onPick={() => void pickDocumentUpload().then((file) => file && setBankDocument(file))}
                onRemove={() => setBankDocument(null)}
              />
            </Section>

            <Section title="Documents">
              <ApplicationDocuments documents={payload.documents.filter((item) => item.kind !== 'photo' && item.kind !== 'gallery')} />
              <UploadField
                label="Qualification document"
                hint="PDF, Word or image, up to 10MB"
                file={qualification}
                onPick={() => void pickDocumentUpload().then((file) => file && setQualification(file))}
                onRemove={() => setQualification(null)}
              />
              <UploadField
                label="ID proof"
                hint="Aadhaar or PAN, PDF/JPG/PNG, up to 10MB"
                file={idProof}
                onPick={() => void pickDocumentUpload().then((file) => file && setIdProof(file))}
                onRemove={() => setIdProof(null)}
              />
            </Section>

            {saving ? (
              <InfoBanner tone="info" title="Saving profile" message={`Upload ${Math.round(progress * 100)}% complete.`} />
            ) : null}

            <PrimaryButton label={saving ? 'Saving…' : 'Save profile'} loading={saving} onPress={() => void onSave()} />
          </>
        ) : null}
      </Screen>
      <BottomNav />
      <ProfessionalToast toast={toast} onHide={() => setToast(null)} />
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pearl },
  content: { gap: 16, paddingBottom: 96 },
  skeleton: { gap: 12 },
  hero: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: brand.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  photo: { width: 72, height: 72, borderRadius: 36, backgroundColor: brand.plumSoft },
  heroCopy: { flex: 1, gap: 4, justifyContent: 'center' },
  name: { fontFamily: customerFonts.bold, fontSize: 20, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  link: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.plum },
  section: {
    backgroundColor: brand.white,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  sectionTitle: { fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  help: { fontFamily: customerFonts.regular, fontSize: 13, lineHeight: 18, color: brand.grey },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  galleryItem: { width: 88, gap: 4 },
  galleryImage: { width: 88, height: 88, borderRadius: 12, backgroundColor: brand.plumSoft },
  galleryDelete: { alignItems: 'center' },
  galleryDeleteText: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.plum },
});
