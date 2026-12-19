import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Switch, Text, View } from 'react-native';

import { AppHeader } from '@/components/common/AppHeader';
import { InfoBanner } from '@/components/common/InfoBanner';
import { OptionChips } from '@/components/common/OptionChips';
import { Button, Input, Screen } from '@/components/ui';
import {
  CITY_OPTIONS,
  EXPERIENCE_OPTIONS,
  GST_STATE_OPTIONS,
} from '@/features/professional/constants';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { ApplicationDocuments } from '@/features/professional/application/ApplicationDocuments';
import { UploadField } from '@/features/professional/setup/UploadField';
import {
  pickDocumentUpload,
  pickGalleryUploads,
  pickImageUpload,
  type PickedUpload,
} from '@/features/professional/setup/uploads';
import {
  fetchConsultationOfferings,
  fetchProfessionalApplication,
  fetchProfessionalRegisterOptions,
  resubmitProfessionalApplication,
  type ApplicationDocument,
  type ConsultationOffering,
  type ProfessionalApplication,
} from '@/services/api/professionalRegistration';
import { brand, customerFonts, spacing } from '@/theme';

export default function ProfessionalResubmitScreen() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [application, setApplication] = useState<ProfessionalApplication | null>(null);
  const [documents, setDocuments] = useState<ApplicationDocument[]>([]);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [offerings, setOfferings] = useState<ConsultationOffering[]>([]);
  const [cities, setCities] = useState<string[]>([...CITY_OPTIONS]);
  const [gstStates, setGstStates] = useState<{ code: string; name: string }[]>(
    GST_STATE_OPTIONS.map((state) => ({ code: state.code, name: state.name })),
  );

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [displayTitle, setDisplayTitle] = useState('');
  const [experience, setExperience] = useState('');
  const [address, setAddress] = useState('');
  const [education, setEducation] = useState('');
  const [education2, setEducation2] = useState('');
  const [comments, setComments] = useState('');
  const [hasGst, setHasGst] = useState(false);
  const [gstNumber, setGstNumber] = useState('');
  const [gstAddress, setGstAddress] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [stateName, setStateName] = useState('');
  const [qualification, setQualification] = useState<PickedUpload | null>(null);
  const [idProof, setIdProof] = useState<PickedUpload | null>(null);
  const [photo, setPhoto] = useState<PickedUpload | null>(null);
  const [gallery, setGallery] = useState<PickedUpload[]>([]);
  const [gstCertificate, setGstCertificate] = useState<PickedUpload | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [appResult, optionsResult] = await Promise.all([
        fetchProfessionalApplication(),
        fetchProfessionalRegisterOptions(),
      ]);
      if (!active) return;
      if (!appResult.ok) {
        setError(appResult.error.message ?? 'Could not load your application.');
        setLoading(false);
        return;
      }
      if (appResult.data.application.application_status !== 'rejected') {
        router.replace(
          appResult.data.application.application_status === 'accepted'
            ? '/professional/dashboard'
            : '/professional/status/pending',
        );
        return;
      }
      const current = appResult.data.application;
      setApplication(current);
      setDocuments(appResult.data.documents);
      setName(current.name ?? '');
      setPhone(current.phone ?? '');
      setCategoryId(current.expert_category_id ? String(current.expert_category_id) : '');
      setServiceId(current.consultation_service_id ? String(current.consultation_service_id) : '');
      setDisplayTitle(current.display_title ?? current.specialization ?? '');
      setExperience(current.experience ?? '');
      setAddress(current.address ?? '');
      setEducation(current.education ?? '');
      setEducation2(current.education2 ?? '');
      setComments(current.comments ?? '');
      setHasGst(Boolean(current.has_gst));
      setGstNumber(current.gst_number ?? '');
      setGstAddress(current.gst_address ?? '');
      setStateCode(current.state_code ?? '');
      setStateName(current.state_name ?? '');
      if (optionsResult.ok) {
        setCategories(optionsResult.data.expert_categories ?? []);
        if (optionsResult.data.cities?.length) setCities(optionsResult.data.cities);
        if (optionsResult.data.gst_states?.length) setGstStates(optionsResult.data.gst_states);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!categoryId) {
      setOfferings([]);
      return;
    }
    let active = true;
    void fetchConsultationOfferings(categoryId).then((result) => {
      if (!active || !result.ok) return;
      setOfferings(result.data.services ?? []);
    });
    return () => {
      active = false;
    };
  }, [categoryId]);

  const onSubmit = async () => {
    if (submitting) return;
    if (phone && !/^\d{6,15}$/.test(phone.trim())) {
      setError('Phone number can only contain 6 to 15 digits.');
      return;
    }
    if (hasGst) {
      if (!gstNumber.trim() || gstNumber.trim().length < 10) {
        setError('GST number must be at least 10 characters.');
        return;
      }
      if (!gstAddress.trim() || !stateCode || !stateName) {
        setError('GST address and state are required when providing GST details.');
        return;
      }
      const hasExistingGst = documents.some((item) => item.kind === 'gst_certificate' && item.present);
      if (!hasExistingGst && !gstCertificate) {
        setError('GST certificate is required when providing GST details.');
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    setProgress(0);
    try {
      const result = await resubmitProfessionalApplication(
        {
          name,
          phone,
          display_title: displayTitle,
          specialization: displayTitle,
          expert_category_id: categoryId,
          consultation_service_id: serviceId,
          experience,
          address,
          education,
          education2,
          comments,
          gst_number: hasGst ? gstNumber : undefined,
          gst_address: hasGst ? gstAddress : undefined,
          state_code: hasGst ? stateCode : undefined,
          state_name: hasGst ? stateName : undefined,
          qualification_document: qualification,
          id_proof_document: idProof,
          profile_photo: photo,
          gallery,
          gst_certificate: gstCertificate,
        },
        setProgress,
      );
      if (!result.ok) {
        const first = result.error.errors ? Object.values(result.error.errors)[0]?.[0] : undefined;
        setError(first ?? result.error.message ?? 'Could not resubmit your application.');
        return;
      }
      router.replace('/professional/status/pending');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Screen contentStyle={styles.content}>
        <AppHeader title="Update application" onBack={() => goBackProfessional('/professional/status/rejected')} />
        <ActivityIndicator color={brand.plum} />
      </Screen>
    );
  }

  return (
    <Screen scroll keyboardAware contentStyle={styles.content}>
      <AppHeader title="Update application" onBack={() => goBackProfessional('/professional/status/rejected')} />
      {application?.rejection_reason ? (
        <InfoBanner tone="warning" title="Rejection feedback" message={application.rejection_reason} />
      ) : null}
      <Text style={styles.help}>Update only the fields or documents that need correction. Existing files stay on file unless you replace them.</Text>

      <Input label="Name" value={name} onChangeText={setName} />
      <Input label="Email" value={application?.email ?? ''} editable={false} />
      <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <OptionChips
        label="Main category"
        options={categories.map((category) => ({ label: category.name, value: String(category.id) }))}
        value={categoryId || undefined}
        onChange={(value) => {
          setCategoryId(value);
          setServiceId('');
        }}
      />
      <OptionChips
        label="Professional type"
        options={offerings.map((service) => ({ label: service.name, value: String(service.id) }))}
        value={serviceId || undefined}
        onChange={setServiceId}
      />
      <Input label="Display title" value={displayTitle} onChangeText={setDisplayTitle} />
      <OptionChips
        label="Professional experience"
        options={[...EXPERIENCE_OPTIONS]}
        value={experience ? (experience as (typeof EXPERIENCE_OPTIONS)[number]['value']) : undefined}
        onChange={setExperience}
      />
      <OptionChips
        label="Location"
        options={cities.map((city) => ({ label: city, value: city }))}
        value={address || undefined}
        onChange={setAddress}
      />
      <Input label="Education or qualification" value={education} onChangeText={setEducation} />
      <Input label="Additional education (optional)" value={education2} onChangeText={setEducation2} />
      <Input
        label="Comments (optional)"
        value={comments}
        onChangeText={setComments}
        multiline
        style={{ minHeight: 88, textAlignVertical: 'top' }}
      />

      <Text style={styles.section}>Current documents</Text>
      <ApplicationDocuments documents={documents} />

      <UploadField
        label="Replace qualification document"
        hint="Leave unchanged to keep the current file"
        file={qualification}
        onPick={() => {
          void pickDocumentUpload().then((file) => {
            if (file) setQualification(file);
          });
        }}
        onRemove={() => setQualification(null)}
      />
      <UploadField
        label="Replace identity proof"
        hint="Leave unchanged to keep the current file"
        file={idProof}
        onPick={() => {
          void pickDocumentUpload().then((file) => {
            if (file) setIdProof(file);
          });
        }}
        onRemove={() => setIdProof(null)}
      />
      <UploadField
        label="Replace profile photo"
        hint="Image · Max 5 MB"
        file={photo}
        onPick={() => {
          void pickImageUpload({ square: true }).then((file) => {
            if (file) setPhoto(file);
          });
        }}
        onRemove={() => setPhoto(null)}
      />
      <Button
        title={gallery.length ? 'Replace gallery images' : 'Add gallery images'}
        variant="secondary"
        onPress={() => {
          void pickGalleryUploads().then((files) => {
            if (files.length) setGallery(files);
          });
        }}
      />

      <View style={styles.gstToggle}>
        <View style={{ flex: 1 }}>
          <Text style={styles.section}>I have GST registration</Text>
        </View>
        <Switch
          value={hasGst}
          onValueChange={setHasGst}
          trackColor={{ true: brand.plum, false: brand.divider }}
        />
      </View>
      {hasGst ? (
        <>
          <Input label="GST number" value={gstNumber} onChangeText={setGstNumber} maxLength={15} autoCapitalize="characters" />
          <OptionChips
            label="GST state"
            options={gstStates.map((state) => ({ label: `${state.code} - ${state.name}`, value: state.code }))}
            value={stateCode || undefined}
            onChange={(code) => {
              const selected = gstStates.find((state) => state.code === code);
              setStateCode(code);
              setStateName(selected?.name ?? '');
            }}
          />
          <Input
            label="GST registered address"
            value={gstAddress}
            onChangeText={setGstAddress}
            multiline
            style={{ minHeight: 88, textAlignVertical: 'top' }}
          />
          <UploadField
            label="Replace GST certificate"
            hint="Required if no certificate is already on file"
            file={gstCertificate}
            onPick={() => {
              void pickDocumentUpload().then((file) => {
                if (file) setGstCertificate(file);
              });
            }}
            onRemove={() => setGstCertificate(null)}
          />
        </>
      ) : null}

      {error ? <InfoBanner tone="error" title="Could not resubmit" message={error} /> : null}
      {submitting ? (
        <InfoBanner tone="info" title="Resubmitting" message={`Uploading… ${Math.round(progress * 100)}%`} />
      ) : null}

      <Button title="Back" variant="ghost" onPress={() => router.back()} disabled={submitting} />
      <Button
        title={submitting ? 'Submitting…' : 'Resubmit application'}
        onPress={() => void onSubmit()}
        loading={submitting}
        disabled={submitting}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  help: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: brand.grey,
  },
  section: {
    fontFamily: customerFonts.semibold,
    fontSize: 14,
    color: brand.ink,
  },
  gstToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
