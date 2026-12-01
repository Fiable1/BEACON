import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { API_BASE, COOKIE_ACCESS, COOKIE_REFRESH, IS_PRODUCTION } from '@/lib/env';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ success: false, message, details }, { status });
}

export function backendUrl(path: string): string {
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function backendFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(backendUrl(path), {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...(init?.body && typeof init.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
}

export async function readEnvelope<T>(response: Response): Promise<
  { ok: true; data: T; meta?: unknown } | { ok: false; message: string; status: number; details?: unknown }
> {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const body = payload as
    | { success?: boolean; data?: T; meta?: unknown; message?: string | string[]; details?: unknown }
    | null;

  if (!response.ok || body?.success === false) {
    const message = Array.isArray(body?.message)
      ? body?.message.join(' ')
      : body?.message || 'The request could not be completed.';
    return { ok: false, message, status: response.status, details: body?.details };
  }
  return { ok: true, data: (body?.data ?? body) as T, meta: body?.meta };
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}

export function setAuthCookies(response: NextResponse, tokens: AuthTokens) {
  response.cookies.set(COOKIE_ACCESS, tokens.accessToken, cookieOptions(Math.max(60, tokens.expiresIn)));
  response.cookies.set(COOKIE_REFRESH, tokens.refreshToken, cookieOptions(60 * 60 * 24 * 30));
}

export function clearAuthCookies(response: NextResponse) {
  response.cookies.set(COOKIE_ACCESS, '', { ...cookieOptions(0) });
  response.cookies.set(COOKIE_REFRESH, '', { ...cookieOptions(0) });
}

export async function getAccessToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(COOKIE_ACCESS)?.value ?? null;
}

export async function getRefreshToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(COOKIE_REFRESH)?.value ?? null;
}

export async function fetchMe(accessToken: string): Promise<Response> {
  return backendFetch('/auth/me', { headers: { Authorization: `Bearer ${accessToken}` } });
}

export async function refreshTokens(refreshToken: string): Promise<AuthTokens | null> {
  const response = await backendFetch('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
  if (!response.ok) return null;
  const result = await readEnvelope<AuthTokens>(response);
  if (!result.ok) return null;
  return result.data;
}

/** Rejects cross-origin state-changing requests when Origin is present. */
export function verifyOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const host = request.headers.get('host');
    return Boolean(host) && originHost === host;
  } catch {
    return false;
  }
}

export function clientIp(request: Request): string | undefined {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim();
  return request.headers.get('x-real-ip') ?? undefined;
}
