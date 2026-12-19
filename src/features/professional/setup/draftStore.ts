import { File, Paths } from 'expo-file-system';

import {
  emptySetupValues,
  type ProfessionalSetupDraft,
} from '@/features/professional/setup/schema';

function draftFile(): File {
  return new File(Paths.document, 'professional-setup-draft.json');
}

export async function loadSetupDraft(): Promise<ProfessionalSetupDraft | null> {
  try {
    const file = draftFile();
    if (!file.exists) return null;
    const raw = await file.text();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ProfessionalSetupDraft>;
    return {
      ...emptySetupValues,
      ...parsed,
      gallery: Array.isArray(parsed.gallery) ? parsed.gallery : [],
      qualification_document: parsed.qualification_document ?? null,
      id_proof_document: parsed.id_proof_document ?? null,
      profile_photo: parsed.profile_photo ?? null,
      gst_certificate: parsed.gst_certificate ?? null,
    };
  } catch {
    return null;
  }
}

export async function saveSetupDraft(values: ProfessionalSetupDraft): Promise<void> {
  try {
    const file = draftFile();
    if (!file.exists) file.create();
    await file.write(JSON.stringify(values));
  } catch {
    // Draft persistence is best-effort; in-memory state still holds the form.
  }
}

export async function clearSetupDraft(): Promise<void> {
  try {
    const file = draftFile();
    if (file.exists) file.delete();
  } catch {
    // Ignore cleanup failures.
  }
}
