import { NextResponse } from 'next/server';
import {
  backendFetch,
  clearAuthCookies,
  getAccessToken,
  getRefreshToken,
  readEnvelope,
  refreshTokens,
  setAuthCookies,
} from '@/lib/server/auth';
import type { SessionUser } from '@/lib/types';

export async function GET() {
  let accessToken = await getAccessToken();
  let tokensToSet: Awaited<ReturnType<typeof refreshTokens>> = null;

  const load = async (token: string) => {
    const response = await backendFetch('/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return { response, result: await readEnvelope<SessionUser>(response) };
  };

  let user: SessionUser | null = null;
  if (accessToken) {
    const attempt = await load(accessToken);
    if (attempt.result.ok) user = attempt.result.data;
  }

  if (!user) {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) {
      const response = NextResponse.json({ success: false }, { status: 401 });
      clearAuthCookies(response);
      return response;
    }
    tokensToSet = await refreshTokens(refreshToken);
    if (!tokensToSet) {
      const response = NextResponse.json({ success: false }, { status: 401 });
      clearAuthCookies(response);
      return response;
    }
    accessToken = tokensToSet.accessToken;
    const retry = await load(accessToken);
    if (!retry.result.ok) {
      const response = NextResponse.json({ success: false }, { status: 401 });
      clearAuthCookies(response);
      return response;
    }
    user = retry.result.data;
  }

  const response = NextResponse.json({ success: true, user });
  if (tokensToSet) setAuthCookies(response, tokensToSet);
  return response;
}
