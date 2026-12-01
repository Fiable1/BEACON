import { NextResponse } from 'next/server';
import {
  backendFetch,
  clientIp,
  jsonError,
  readEnvelope,
  setAuthCookies,
  verifyOrigin,
  type AuthTokens,
} from '@/lib/server/auth';
import type { SessionUser } from '@/lib/types';

interface LoginResult extends AuthTokens {
  user: SessionUser;
}

export async function POST(request: Request) {
  if (!verifyOrigin(request)) return jsonError('Request blocked.', 403);

  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid request body.');
  }

  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password) return jsonError('Enter your email address and password.');

  const response = await backendFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
    headers: {
      'User-Agent': request.headers.get('user-agent') ?? 'BEACON Admin',
      ...(clientIp(request) ? { 'X-Forwarded-For': clientIp(request)! } : {}),
    },
  });

  const result = await readEnvelope<LoginResult>(response);
  if (!result.ok) {
    return NextResponse.json(
      { success: false, message: result.message, details: result.details },
      { status: result.status },
    );
  }

  const next = NextResponse.json({ success: true, user: result.data.user });
  setAuthCookies(next, result.data);
  return next;
}
