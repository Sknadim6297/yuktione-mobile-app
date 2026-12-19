import {
  APP_CONFIG,
  buildOriginUrl,
  buildVersionedApiUrl,
  isApiConfigured,
} from '@/constants/config';
import { getProfessionalAuthToken } from '@/services/api/professionalTokenStorage';
import { getAuthToken } from '@/services/api/tokenStorage';
import type { ApiErrorBody, ApiResult, RequestOptions } from '@/services/api/types';

/** Fail fast with a clear message instead of hanging when the server is unreachable. */
const REQUEST_TIMEOUT_MS = 15_000;

/** The server sends the OTP email synchronously (SMTP can take 15s+), so allow more time. */
export const OTP_REQUEST_TIMEOUT_MS = 90_000;

export class ApiClientError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody;

  constructor(message: string, status: number, body: ApiErrorBody = {}) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.body = body;
  }
}

export type ApiRequestMode = 'origin' | 'public' | 'v1';

export type ExtendedRequestOptions = RequestOptions & {
  /**
   * - origin: path is absolute on Laravel origin (e.g. /api/...)
   * - public: path is under /api (availability)
   * - v1: path is under /api/v1 (Sanctum customer auth)
   */
  mode?: ApiRequestMode;
  /** Customer and professional tokens are stored separately — never share a bearer. */
  authRole?: 'customer' | 'professional';
};

function resolveUrl(options: ExtendedRequestOptions): string {
  const path = options.path.startsWith('/') ? options.path : `/${options.path}`;
  const mode = options.mode ?? 'v1';

  if (mode === 'origin') {
    return buildOriginUrl(path);
  }
  if (mode === 'public') {
    return buildOriginUrl(
      path.startsWith('/api/') || path === '/api'
        ? path
        : `${APP_CONFIG.publicApiPrefix}${path}`,
    );
  }
  const pathname = path.split(/[?#]/, 1)[0] ?? '';
  return pathname === APP_CONFIG.apiVersionPath || pathname.startsWith(`${APP_CONFIG.apiVersionPath}/`)
    ? buildOriginUrl(path)
    : buildVersionedApiUrl(path);
}

function diagnosticUrl(url: string): string {
  return (url.split(/[?#]/, 1)[0] ?? '')
    .replace(/(\/\/)[^/]*@/, '$1')
    .replace(/\/(?:\d+|[^/]*[%@][^/]*|[\w-]{24,})(?=\/|$)/g, '/[redacted]');
}

function logRequest(method: string, url: string, status: number, reason: string) {
  if (typeof __DEV__ !== 'undefined' && __DEV__ && APP_CONFIG.appEnv === 'development') {
    console.info('[YuktiOne API]', {
      baseUrl: diagnosticUrl(APP_CONFIG.apiBaseUrl),
      method,
      endpoint: diagnosticUrl(url),
      status,
      reason,
    });
  }
}

/**
 * Centralized HTTP client.
 * Availability: mode "public". Customer Sanctum auth: mode "v1".
 */
export async function apiRequest<T>(
  options: ExtendedRequestOptions,
): Promise<ApiResult<T>> {
  const method = options.method ?? 'GET';
  if (!isApiConfigured()) {
    logRequest(method, options.path, 0, 'API origin missing or rejected');
    return {
      ok: false,
      status: 0,
      error: {
        message:
          'API base URL is not configured. Set EXPO_PUBLIC_API_BASE_URL to your Laravel origin (without /api).',
      },
    };
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const url = resolveUrl(options);
  if (options.auth !== false) {
    try {
      const token =
        options.authRole === 'professional'
          ? await getProfessionalAuthToken()
          : await getAuthToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      logRequest(method, url, 0, 'Could not read the stored session');
      return { ok: false, status: 0, error: { message: 'Could not read your saved session. Try again.' } };
    }
  }

  // Without a timeout an unreachable server (wrong IP, firewall, different Wi-Fi)
  // leaves the UI waiting forever, which looks like "nothing happens".
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs ?? REQUEST_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      options.signal.addEventListener('abort', onExternalAbort);
    }
  }

  let status = 0;
  let readingJson = false;
  logRequest(method, url, 0, 'Sending request');
  try {
    const response = await fetch(url, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    status = response.status;
    if (status === 204 || status === 205) {
      logRequest(method, url, status, 'No content');
      return { ok: true, status, data: null as T };
    }

    const contentType = response.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase();
    const isJson = contentType === 'application/json' || Boolean(contentType?.endsWith('+json'));
    if (!isJson) {
      logRequest(method, url, status, 'Expected JSON; received a non-JSON response');
      return { ok: false, status, error: { message: `The YuktiOne server returned a non-JSON response (HTTP ${status}).` } };
    }

    readingJson = true;
    const payload: unknown = await response.json();
    if (!response.ok) {
      logRequest(method, url, status, 'HTTP request rejected');
      const error = payload && typeof payload === 'object'
        ? (payload as ApiErrorBody)
        : { message: `Request failed (HTTP ${status}).` };
      return { ok: false, status, error };
    }
    if (payload === null) {
      logRequest(method, url, status, 'Expected JSON data; received null');
      return { ok: false, status, error: { message: `The YuktiOne server returned empty JSON (HTTP ${status}).` } };
    }
    logRequest(method, url, status, 'Response received');
    return { ok: true, status, data: payload as T };
  } catch (error) {
    if (timedOut) {
      logRequest(method, url, status, status ? 'Timed out reading the response' : 'Timed out waiting for a response');
      return {
        ok: false,
        status,
        error: {
          message: status
            ? `The YuktiOne response timed out (HTTP ${status}). Try again.`
            : 'The YuktiOne server did not respond in time. Check your connection and try again.',
        },
      };
    }

    if (controller.signal.aborted) {
      logRequest(method, url, status, 'Request cancelled');
      return {
        ok: false,
        status: 0,
        error: { message: 'Request cancelled' },
      };
    }

    if (readingJson) {
      const reason = error instanceof SyntaxError ? 'Invalid JSON' : 'Could not read the response body';
      logRequest(method, url, status, reason);
      return { ok: false, status, error: { message: `${reason} from the YuktiOne server (HTTP ${status}).` } };
    }

    const rawMessage = error instanceof Error ? error.message : '';
    const knownReason = rawMessage.match(/^(?:Network request failed|Failed to fetch|Load failed)\.?$/i)?.[0];
    logRequest(method, url, status, knownReason ?? 'Fetch failed before receiving an HTTP response');
    return { ok: false, status: 0, error: { message: 'Could not connect to YuktiOne. Check your connection and try again.' } };
  } finally {
    clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}

const MULTIPART_TIMEOUT_MS = 120_000;

/**
 * Multipart uploads must not set Content-Type; the runtime adds the boundary.
 * XMLHttpRequest is used so upload progress can be reported.
 */
export async function apiMultipartRequest<T>(options: {
  path: string;
  form: FormData;
  method?: 'POST' | 'PUT' | 'PATCH';
  auth?: boolean;
  authRole?: 'customer' | 'professional';
  timeoutMs?: number;
  onProgress?: (ratio: number) => void;
  signal?: AbortSignal;
}): Promise<ApiResult<T>> {
  const method = options.method ?? 'POST';
  if (!isApiConfigured()) {
    return {
      ok: false,
      status: 0,
      error: {
        message:
          'API base URL is not configured. Set EXPO_PUBLIC_API_BASE_URL to your Laravel origin (without /api).',
      },
    };
  }

  const url = resolveUrl({ path: options.path, mode: 'v1' });
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (options.auth !== false) {
    try {
      const token =
        options.authRole === 'professional'
          ? await getProfessionalAuthToken()
          : await getAuthToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      return { ok: false, status: 0, error: { message: 'Could not read your saved session. Try again.' } };
    }
  }

  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    Object.entries(headers).forEach(([key, value]) => xhr.setRequestHeader(key, value));
    xhr.timeout = options.timeoutMs ?? MULTIPART_TIMEOUT_MS;
    xhr.responseType = 'text';

    xhr.upload.onprogress = (event) => {
      if (!options.onProgress || !event.lengthComputable || event.total <= 0) return;
      options.onProgress(Math.min(1, event.loaded / event.total));
    };

    const finish = (result: ApiResult<T>) => {
      options.signal?.removeEventListener('abort', onAbort);
      resolve(result);
    };

    const onAbort = () => xhr.abort();
    if (options.signal) {
      if (options.signal.aborted) {
        finish({ ok: false, status: 0, error: { message: 'Request cancelled' } });
        return;
      }
      options.signal.addEventListener('abort', onAbort);
    }

    xhr.onload = () => {
      const status = xhr.status;
      let payload: unknown = null;
      try {
        payload = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        finish({
          ok: false,
          status,
          error: { message: `The YuktiOne server returned a non-JSON response (HTTP ${status}).` },
        });
        return;
      }
      if (status < 200 || status >= 300) {
        const error =
          payload && typeof payload === 'object'
            ? (payload as ApiErrorBody)
            : { message: `Request failed (HTTP ${status}).` };
        finish({ ok: false, status, error });
        return;
      }
      finish({ ok: true, status, data: payload as T });
    };
    xhr.onerror = () => {
      finish({
        ok: false,
        status: 0,
        error: { message: 'Could not connect to YuktiOne. Check your connection and try again.' },
      });
    };
    xhr.ontimeout = () => {
      finish({
        ok: false,
        status: 0,
        error: { message: 'The YuktiOne server did not respond in time. Check your connection and try again.' },
      });
    };
    xhr.onabort = () => {
      finish({ ok: false, status: 0, error: { message: 'Request cancelled' } });
    };

    xhr.send(options.form);
  });
}

export const apiClient = {
  get: <T>(path: string, auth = true, mode: ApiRequestMode = 'v1') =>
    apiRequest<T>({ method: 'GET', path, auth, mode }),
  post: <T>(
    path: string,
    body?: unknown,
    auth = true,
    mode: ApiRequestMode = 'v1',
  ) => apiRequest<T>({ method: 'POST', path, body, auth, mode }),
  put: <T>(
    path: string,
    body?: unknown,
    auth = true,
    mode: ApiRequestMode = 'v1',
  ) => apiRequest<T>({ method: 'PUT', path, body, auth, mode }),
  patch: <T>(
    path: string,
    body?: unknown,
    auth = true,
    mode: ApiRequestMode = 'v1',
  ) => apiRequest<T>({ method: 'PATCH', path, body, auth, mode }),
  delete: <T>(path: string, auth = true, mode: ApiRequestMode = 'v1') =>
    apiRequest<T>({ method: 'DELETE', path, auth, mode }),
};
