import { API_BASE } from './env';
import type { ApiEnvelope } from './types';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path.startsWith('/') ? path : `/${path}`}`, {
      ...init,
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        ...(init?.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError('The service is temporarily unavailable. Please try again shortly.', 503);
  }

  const isJson = (response.headers.get('content-type') ?? '').includes('application/json');
  if (!isJson) {
    if (!response.ok) throw new ApiError('The request could not be completed.', response.status);
    return (await response.text()) as T;
  }

  const payload = (await response.json()) as
    | ApiEnvelope<T>
    | { success: false; message?: string | string[]; details?: unknown };

  if (!response.ok || payload.success === false) {
    const message = 'message' in payload ? payload.message : undefined;
    throw new ApiError(
      Array.isArray(message) ? message.join(' ') : message || 'The request could not be completed.',
      response.status,
      'details' in payload ? payload.details : undefined,
    );
  }

  return payload.data;
}

export async function apiFetchWithMeta<T>(
  path: string,
  init?: RequestInit,
): Promise<{ data: T; meta?: ApiEnvelope<T>['meta'] }> {
  const response = await fetch(`${API_BASE}${path.startsWith('/') ? path : `/${path}`}`, {
    ...init,
    cache: 'no-store',
    headers: { Accept: 'application/json', ...init?.headers },
  });
  const payload = (await response.json()) as
    | ApiEnvelope<T>
    | { success: false; message?: string | string[]; details?: unknown };
  if (!response.ok || payload.success === false) {
    const message = 'message' in payload ? payload.message : undefined;
    throw new ApiError(
      Array.isArray(message) ? message.join(' ') : message || 'The request could not be completed.',
      response.status,
    );
  }
  return { data: payload.data, meta: payload.meta };
}

/** Returns null instead of throwing so public pages can render honest fallbacks. */
export async function safePublicFetch<T>(path: string): Promise<T | null> {
  try {
    return await apiFetch<T>(path);
  } catch {
    return null;
  }
}

export async function safePublicList<T>(path: string): Promise<T[]> {
  const data = await safePublicFetch<T[]>(path);
  return Array.isArray(data) ? data : [];
}
