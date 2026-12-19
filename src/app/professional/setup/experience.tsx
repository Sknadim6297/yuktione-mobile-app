import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AppHeader } from '@/components/common/AppHeader';
import { OptionChips } from '@/components/common/OptionChips';
import { StepProgress } from '@/components/common/StepProgress';
import { Button, Input, Screen } from '@/components/ui';
import { GST_STATE_OPTIONS, SETUP_STEPS } from '@/features/professional/constants';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { useSetupForm } from '@/features/professional/setup/SetupFormContext';
import {
  documentsSchema,
  fieldErrorsFromZod,
} from '@/features/professional/setup/schema';
import { UploadField } from '@/features/professional/setup/UploadField';
import {
  pickDocumentUpload,
  pickGalleryUploads,
  pickImageUpload,
} from '@/features/professional/setup/uploads';
import { fetchProfessionalRegisterOptions } from '@/services/api/professionalRegistration';
import { brand, customerFonts, spacing } from '@/theme';

export default function SetupDocumentsScreen() {
  const { values, updateValues } = useSetupForm();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [gstStates, setGstStates] = useState<{ code: string; name: string }[]>(
    GST_STATE_OPTIONS.map((state) => ({ code: state.code, name: state.name })),
  );

  useEffect(() => {
    void fetchProfessionalRegisterOptions().then((result) => {
      if (result.ok && result.data.gst_states?.length) {
        setGstStates(result.data.gst_states);
      }
    });
  }, []);

  const onNext = () => {
    const parsed = documentsSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrorsFromZod(parsed.error));
      return;
    }
    setErrors({});
    router.push('/professional/setup/review');
  };

  return (
    <Screen scroll keyboardAware contentStyle={styles.content}>
      <AppHeader title="Professional registration" onBack={() => goBackProfessional('/professional/setup/qualifications')} />
      <StepProgress steps={[...SETUP_STEPS]} currentIndex={2} />

      <UploadField
        label="Qualification document"
        hint="Document or image · Max 10 MB"
        required
        file={values.qualification_document}
        error={errors.qualification_document}
        onPick={() => {
          void pickDocumentUpload().then((file) => {
            if (file) updateValues({ qualification_document: file });
          });
        }}
        onRemove={() => updateValues({ qualification_document: null })}
      />
      <UploadField
        label="Identity proof"
        hint="Aadhaar or PAN · Document or image · Max 10 MB"
        required
        file={values.id_proof_document}
        error={errors.id_proof_document}
        onPick={() => {
          void pickDocumentUpload().then((file) => {
            if (file) updateValues({ id_proof_document: file });
          });
        }}
        onRemove={() => updateValues({ id_proof_document: null })}
      />

      <View style={styles.gstToggle}>
        <View style={styles.gstCopy}>
          <Text style={styles.gstTitle}>I have GST registration</Text>
          <Text style={styles.gstHint}>Optional. Select this to add your GST details.</Text>
        </View>
        <Switch
          value={values.has_gst}
          onValueChange={(has_gst) =>
            updateValues(
              has_gst
                ? { has_gst }
                : {
                    has_gst,
                    gst_number: '',
                    gst_address: '',
                    state_code: '',
                    state_name: '',
                    gst_certificate: null,
                  },
            )
          }
          trackColor={{ true: brand.plum, false: brand.divider }}
        />
      </View>

      {values.has_gst ? (
        <View style={styles.form}>
          <Input
            label="GST number"
            value={values.gst_number}
            onChangeText={(gst_number) => updateValues({ gst_number })}
            error={errors.gst_number}
            maxLength={15}
            autoCapitalize="characters"
          />
          <OptionChips
            label="GST state"
            options={gstStates.map((state) => ({
              label: `${state.code} - ${state.name}`,
              value: state.code,
            }))}
            value={values.state_code || undefined}
            onChange={(state_code) => {
              const selected = gstStates.find((state) => state.code === state_code);
              updateValues({ state_code, state_name: selected?.name ?? '' });
            }}
            error={errors.state_code}
          />
          <Input
            label="GST registered address"
            value={values.gst_address}
            onChangeText={(gst_address) => updateValues({ gst_address })}
            error={errors.gst_address}
            multiline
            style={{ minHeight: 88, textAlignVertical: 'top' }}
          />
          <UploadField
            label="GST certificate"
            hint="Document or image · Max 10 MB"
            required
            file={values.gst_certificate}
            error={errors.gst_certificate}
            onPick={() => {
              void pickDocumentUpload().then((file) => {
                if (file) updateValues({ gst_certificate: file });
              });
            }}
            onRemove={() => updateValues({ gst_certificate: null })}
          />
        </View>
      ) : null}

      <UploadField
        label="Profile photo (optional)"
        hint="Image · Max 5 MB"
        file={values.profile_photo}
        error={errors.profile_photo}
        onPick={() => {
          void pickImageUpload({ square: true }).then((file) => {
            if (file) updateValues({ profile_photo: file });
          });
        }}
        onRemove={() => updateValues({ profile_photo: null })}
      />

      <View style={styles.gallery}>
        <Text style={styles.gstTitle}>Gallery images (optional)</Text>
        <Text style={styles.gstHint}>Add photos now or later from your profile after approval.</Text>
        <View style={styles.galleryRow}>
          {values.gallery.map((file, index) => (
            <View key={`${file.uri}-${index}`} style={styles.galleryItem}>
              <Image source={{ uri: file.uri }} style={styles.galleryImage} />
              <Pressable
                onPress={() =>
                  updateValues({
                    gallery: values.gallery.filter((_, itemIndex) => itemIndex !== index),
                  })
                }
              >
                <Text style={styles.remove}>Remove</Text>
              </Pressable>
            </View>
          ))}
        </View>
        <Button
          title={values.gallery.length ? 'Replace gallery images' : 'Add gallery images'}
          variant="secondary"
          onPress={() => {
            void pickGalleryUploads().then((files) => {
              if (files.length) updateValues({ gallery: files });
            });
          }}
        />
      </View>

      <View style={styles.actions}>
        <Button title="Back" variant="ghost" onPress={() => router.back()} />
        <Button title="Continue" onPress={onNext} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  form: {
    gap: spacing.lg,
  },
  gstToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
    padding: 12,
  },
  gstCopy: { flex: 1, gap: 4 },
  gstTitle: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.ink,
  },
  gstHint: {
    fontFamily: customerFonts.regular,
    fontSize: 12,
    color: brand.grey,
  },
  gallery: { gap: 8 },
  galleryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  galleryItem: { width: 88, gap: 4 },
  galleryImage: {
    width: 88,
    height: 88,
    borderRadius: 10,
    backgroundColor: brand.plumSoft,
  },
  remove: {
    fontFamily: customerFonts.semibold,
    fontSize: 12,
    color: '#C4314B',
    textAlign: 'center',
  },
  actions: {
    gap: spacing.md,
  },
});
