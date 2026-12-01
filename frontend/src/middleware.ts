import { NextResponse, type NextRequest } from 'next/server';

const ACCESS = 'beacon_access';
const REFRESH = 'beacon_refresh';

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === '/admin/login') return NextResponse.next();

  const hasSession = Boolean(request.cookies.get(ACCESS) || request.cookies.get(REFRESH));
  if (!hasSession) {
    const login = new URL('/admin/login', request.url);
    login.searchParams.set('next', `${pathname}${search}`);
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*'],
};
