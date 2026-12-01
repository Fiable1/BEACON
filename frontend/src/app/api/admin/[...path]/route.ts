import { NextResponse } from 'next/server';
import {
  backendFetch,
  clearAuthCookies,
  getAccessToken,
  getRefreshToken,
  refreshTokens,
  setAuthCookies,
  verifyOrigin,
} from '@/lib/server/auth';

const ALLOWED_METHODS = new Set(['GET', 'POST', 'PATCH', 'PUT', 'DELETE']);

type Params = { params: Promise<{ path: string[] }> };

async function proxy(request: Request, context: Params) {
  if (!ALLOWED_METHODS.has(request.method)) {
    return NextResponse.json({ success: false, message: 'Method not allowed.' }, { status: 405 });
  }
  if (request.method !== 'GET' && !verifyOrigin(request)) {
    return NextResponse.json({ success: false, message: 'Request blocked.' }, { status: 403 });
  }

  const { path } = await context.params;
  const joined = path.join('/');
  // Never proxy public or unauthenticated endpoints through the admin surface.
  if (joined.startsWith('public/') || joined.startsWith('auth/login') || joined.startsWith('auth/refresh')) {
    return NextResponse.json({ success: false, message: 'Not found.' }, { status: 404 });
  }

  const url = new URL(request.url);
  const target = `/${joined}${url.search}`;

  const contentType = request.headers.get('content-type') ?? '';
  const bodyBuffer =
    request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer();
  const body = bodyBuffer && bodyBuffer.byteLength ? bodyBuffer : undefined;

  const call = async (token: string) => {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      Accept: request.headers.get('accept') ?? 'application/json',
    };
    if (body && contentType) headers['Content-Type'] = contentType;
    const userAgent = request.headers.get('user-agent');
    if (userAgent) headers['User-Agent'] = userAgent;
    return backendFetch(target, { method: request.method, headers, body });
  };

  let accessToken = await getAccessToken();
  let refreshed: Awaited<ReturnType<typeof refreshTokens>> = null;

  let upstream: Response | null = null;
  if (accessToken) {
    upstream = await call(accessToken);
    if (upstream.status === 401) upstream = null;
  }

  if (!upstream) {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) {
      const response = NextResponse.json({ success: false, message: 'Unauthorised.' }, { status: 401 });
      clearAuthCookies(response);
      return response;
    }
    refreshed = await refreshTokens(refreshToken);
    if (!refreshed) {
      const response = NextResponse.json({ success: false, message: 'Unauthorised.' }, { status: 401 });
      clearAuthCookies(response);
      return response;
    }
    upstream = await call(refreshed.accessToken);
  }

  const upstreamType = upstream.headers.get('content-type') ?? 'application/json';
  const payload = await upstream.arrayBuffer();
  const response = new NextResponse(payload, {
    status: upstream.status,
    headers: {
      'Content-Type': upstreamType,
      'Cache-Control': 'no-store',
      ...(upstream.headers.get('content-disposition')
        ? { 'Content-Disposition': upstream.headers.get('content-disposition')! }
        : {}),
    },
  });
  if (refreshed) setAuthCookies(response, refreshed);
  return response;
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
