import { NextResponse } from 'next/server';
import {
  backendFetch,
  clearAuthCookies,
  getRefreshToken,
  verifyOrigin,
} from '@/lib/server/auth';

export async function POST(request: Request) {
  if (!verifyOrigin(request)) return NextResponse.json({ success: false }, { status: 403 });

  const refreshToken = await getRefreshToken();
  if (refreshToken) {
    await backendFetch('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }).catch(() => undefined);
  }

  const response = NextResponse.json({ success: true });
  clearAuthCookies(response);
  return response;
}
