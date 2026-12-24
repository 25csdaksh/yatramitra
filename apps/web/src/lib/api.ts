import type { ApiErrorResponse, ApiResponse } from '@yatra-mitra/shared';

export const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) || '/api/v1';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string[] | string>;

  constructor(status: number, code: string, message: string, details?: Record<string, string[] | string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

let memoryCsrfToken: string | null = null;
export function setCsrfToken(token: string | null) {
  memoryCsrfToken = token;
}

function readCsrfToken(): string | null {
  return memoryCsrfToken || getCookie('ym_csrf');
}

interface RequestOptions extends RequestInit {
  query?: Record<string, string | number | boolean | undefined | null>;
  skipAuthRefresh?: boolean;
  idempotencyKey?: string;
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...(readCsrfToken() ? { 'X-CSRF-Token': readCsrfToken()! } : {}),
      },
    })
      .then(async (res) => {
        if (!res.ok) return false;
        const body = (await res.json()) as ApiResponse<{ csrfToken?: string }>;
        if (body.data?.csrfToken) setCsrfToken(body.data.csrfToken);
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const { query, skipAuthRefresh, idempotencyKey, headers, ...rest } = options;

  let url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  if (query) {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') {
        sp.set(k, String(v));
      }
    }
    const qs = sp.toString();
    if (qs) url += `?${qs}`;
  }

  const method = (rest.method ?? 'GET').toUpperCase();
  const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const csrf = readCsrfToken();

  const mergedHeaders: Record<string, string> = {
    ...(rest.body && !(rest.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
    ...(isMutation && csrf ? { 'X-CSRF-Token': csrf } : {}),
    ...(idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {}),
    ...(headers as Record<string, string>),
  };

  const response = await fetch(url, {
    ...rest,
    method,
    credentials: 'include',
    headers: mergedHeaders,
  });

  if (response.status === 401 && !skipAuthRefresh && !path.startsWith('/auth/')) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, skipAuthRefresh: true });
    }
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    if (!response.ok) {
      throw new ApiClientError(response.status, 'HTTP_ERROR', `Request failed with status ${response.status}`);
    }
  }

  if (!response.ok) {
    const errPayload = payload as ApiErrorResponse | null;
    throw new ApiClientError(
      response.status,
      errPayload?.error?.code ?? 'REQUEST_FAILED',
      errPayload?.error?.message ?? 'Something went wrong. Please try again.',
      errPayload?.error?.details
    );
  }

  return payload as ApiResponse<T>;
}

export async function downloadProtectedPdf(path: string, filename: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'GET',
    credentials: 'include',
  });
  if (!response.ok) {
    throw new ApiClientError(response.status, 'DOWNLOAD_FAILED', 'Could not download document.');
  }
  const blob = await response.blob();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}
