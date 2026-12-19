import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { isImageUpload, type PickedUpload } from '@/features/professional/setup/uploads';
import { brand, customerFonts } from '@/theme';

type UploadFieldProps = {
  label: string;
  hint: string;
  required?: boolean;
  file: PickedUpload | null;
  error?: string;
  onPick: () => void;
  onRemove: () => void;
};

export function UploadField({
  label,
  hint,
  required,
  file,
  error,
  onPick,
  onRemove,
}: UploadFieldProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      {file ? (
        <View style={styles.preview}>
          {isImageUpload(file) ? (
            <Image source={{ uri: file.uri }} style={styles.thumb} />
          ) : (
            <View style={styles.fileIcon}>
              <Ionicons name="document-text-outline" size={22} color={brand.plum} />
            </View>
          )}
          <View style={styles.previewText}>
            <Text style={styles.fileName} numberOfLines={2}>
              {file.fileName}
            </Text>
            <Text style={styles.hint}>{hint}</Text>
          </View>
        </View>
      ) : (
        <Pressable onPress={onPick} style={styles.drop}>
          <Ionicons name="cloud-upload-outline" size={22} color={brand.plum} />
          <Text style={styles.dropTitle}>Choose file</Text>
          <Text style={styles.hint}>{hint}</Text>
        </Pressable>
      )}
      {file ? (
        <View style={styles.actions}>
          <Pressable onPress={onPick} hitSlop={8}>
            <Text style={styles.link}>Replace</Text>
          </Pressable>
          <Pressable onPress={onRemove} hitSlop={8}>
            <Text style={styles.remove}>Remove</Text>
          </Pressable>
        </View>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  label: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.ink,
  },
  required: { color: '#C4314B' },
  drop: {
    minHeight: 88,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: brand.plum,
    backgroundColor: brand.plumSoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: 12,
  },
  dropTitle: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.ink,
  },
  preview: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
    backgroundColor: brand.white,
    padding: 10,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: brand.plumSoft,
  },
  fileIcon: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: brand.plumSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewText: { flex: 1, gap: 2 },
  fileName: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.ink,
  },
  hint: {
    fontFamily: customerFonts.regular,
    fontSize: 11.5,
    color: brand.grey,
  },
  actions: {
    flexDirection: 'row',
    gap: 16,
  },
  link: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.plum,
  },
  remove: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: '#C4314B',
  },
  error: {
    fontFamily: customerFonts.regular,
    fontSize: 12.5,
    color: '#C4314B',
  },
});
