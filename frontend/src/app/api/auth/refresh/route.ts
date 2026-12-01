import { NextResponse } from 'next/server';
import {
  clearAuthCookies,
  getRefreshToken,
  refreshTokens,
  setAuthCookies,
  verifyOrigin,
} from '@/lib/server/auth';

export async function POST(request: Request) {
  if (!verifyOrigin(request)) return NextResponse.json({ success: false }, { status: 403 });

  const refreshToken = await getRefreshToken();
  if (!refreshToken) return NextResponse.json({ success: false }, { status: 401 });

  const tokens = await refreshTokens(refreshToken);
  if (!tokens) {
    const response = NextResponse.json({ success: false }, { status: 401 });
    clearAuthCookies(response);
    return response;
  }

  const response = NextResponse.json({ success: true });
  setAuthCookies(response, tokens);
  return response;
}
