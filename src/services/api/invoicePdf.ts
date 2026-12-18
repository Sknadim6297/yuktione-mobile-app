import { buildVersionedApiUrl, isApiConfigured } from '@/constants/config';
import { MySpaceRequestError } from '@/services/api/mySpace';
import { getAuthToken } from '@/services/api/tokenStorage';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

const CACHE_FOLDER = 'yuktione-invoices';

export type InvoicePdfResult = {
  uri: string;
  fileName: string;
  file: File;
};

function invoiceDirectory(): Directory {
  const dir = new Directory(Paths.cache, CACHE_FOLDER);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

function safeFileName(id: number, invoiceNo?: string | null): string {
  const base = (invoiceNo ?? `INV-${String(id).padStart(6, '0')}`).replace(/[^A-Za-z0-9_-]/g, '_');
  return `${base || `invoice-${id}`}.pdf`;
}

/** Remove cached invoice PDFs so temporary files do not pile up. */
export async function clearCachedInvoicePdfs(keepFileName?: string): Promise<void> {
  try {
    const dir = new Directory(Paths.cache, CACHE_FOLDER);
    if (!dir.exists) return;
    for (const entry of dir.list()) {
      if (!(entry instanceof File)) continue;
      if (!entry.name.endsWith('.pdf')) continue;
      if (keepFileName && entry.name === keepFileName) continue;
      try {
        entry.delete();
      } catch {
        // Best-effort cleanup.
      }
    }
  } catch {
    // Best-effort cleanup only.
  }
}

/**
 * Download the ownership-validated invoice PDF with the customer's Bearer token.
 * Tokens are never placed in the URL.
 */
export async function downloadInvoicePdf(
  id: number,
  invoiceNo?: string | null,
): Promise<InvoicePdfResult> {
  if (!isApiConfigured()) {
    throw new MySpaceRequestError('API base URL is not configured.', 0);
  }
  if (!Number.isFinite(id) || id <= 0) {
    throw new MySpaceRequestError('Invalid invoice.', 422);
  }

  const token = await getAuthToken();
  if (!token) {
    throw new MySpaceRequestError('Sign in required to download this invoice.', 401);
  }

  const fileName = safeFileName(id, invoiceNo);
  await clearCachedInvoicePdfs(fileName);

  const dir = invoiceDirectory();
  const destination = new File(dir, fileName);
  const url = buildVersionedApiUrl(`/my/billing/${id}/invoice`);

  let downloaded: File;
  try {
    downloaded = await File.downloadFileAsync(url, destination, {
      headers: {
        Accept: 'application/pdf',
        Authorization: `Bearer ${token}`,
      },
      idempotent: true,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not download invoice.';
    if (/401/.test(message)) {
      throw new MySpaceRequestError('Sign in required to download this invoice.', 401);
    }
    if (/403|404/.test(message)) {
      throw new MySpaceRequestError('Invoice not found on your account.', /403/.test(message) ? 403 : 404);
    }
    throw new MySpaceRequestError(message || 'Could not download invoice.', 0);
  }

  if (!downloaded.exists || (typeof downloaded.size === 'number' && downloaded.size < 64)) {
    try {
      downloaded.delete();
    } catch {
      // ignore
    }
    throw new MySpaceRequestError('The invoice file was empty or incomplete.', 0);
  }

  // DomPDF responses may include leading whitespace before %PDF; strip it so native viewers accept the file.
  await normalizePdfBytes(downloaded);

  return {
    uri: downloaded.uri,
    fileName,
    file: downloaded,
  };
}

async function normalizePdfBytes(file: File): Promise<void> {
  try {
    const bytes = await file.bytes();
    let start = 0;
    while (
      start < bytes.length &&
      (bytes[start] === 0x20 || bytes[start] === 0x09 || bytes[start] === 0x0d || bytes[start] === 0x0a)
    ) {
      start += 1;
    }
    if (start === 0 || start + 4 > bytes.length) return;
    if (
      bytes[start] !== 0x25 ||
      bytes[start + 1] !== 0x50 ||
      bytes[start + 2] !== 0x44 ||
      bytes[start + 3] !== 0x46
    ) {
      return;
    }
    await file.write(bytes.subarray(start));
  } catch {
    // Best-effort only; share/preview may still work with the raw download.
  }
}

/** Open the platform PDF viewer when available; otherwise fall back to the share sheet. */
export async function viewInvoicePdf(file: InvoicePdfResult): Promise<'preview' | 'share'> {
  try {
    if (await File.canPreview(file.file)) {
      await File.preview(file.file, { mimeType: 'application/pdf', title: file.fileName });
      return 'preview';
    }
  } catch {
    // Fall through to share sheet.
  }
  await shareInvoicePdf(file);
  return 'share';
}

/** Open the system share sheet for a downloaded invoice PDF. */
export async function shareInvoicePdf(file: InvoicePdfResult): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new MySpaceRequestError(
      Platform.OS === 'web'
        ? 'PDF sharing is not available in the web preview.'
        : 'Sharing is not available on this device.',
      0,
    );
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/pdf',
    dialogTitle: file.fileName,
    UTI: 'com.adobe.pdf',
  });
}
