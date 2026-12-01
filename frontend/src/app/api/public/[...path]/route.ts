import { NextResponse } from 'next/server';
import { backendFetch, clientIp, jsonError, verifyOrigin } from '@/lib/server/auth';

const ALLOWED = [
  /^contact\/enquiries$/,
  /^newsletter\/subscribe$/,
  /^newsletter\/confirm$/,
  /^careers\/[a-z0-9-]+\/apply$/,
  /^analytics\/pageview$/,
];

type Params = { params: Promise<{ path: string[] }> };

async function proxy(request: Request, context: Params) {
  if (request.method !== 'POST') {
    return NextResponse.json({ success: false, message: 'Method not allowed.' }, { status: 405 });
  }
  if (!verifyOrigin(request)) return jsonError('Request blocked.', 403);

  const { path } = await context.params;
  const joined = path.join('/');
  if (!ALLOWED.some((pattern) => pattern.test(joined))) {
    return NextResponse.json({ success: false, message: 'Not found.' }, { status: 404 });
  }

  const contentType = request.headers.get('content-type') ?? '';
  const body = await request.arrayBuffer();

  const upstream = await backendFetch(`/public/${joined}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      ...(contentType ? { 'Content-Type': contentType } : {}),
      'User-Agent': request.headers.get('user-agent') ?? 'BEACON Web',
      ...(clientIp(request) ? { 'X-Forwarded-For': clientIp(request)! } : {}),
    },
    body,
  });

  const upstreamType = upstream.headers.get('content-type') ?? 'application/json';
  return new NextResponse(await upstream.arrayBuffer(), {
    status: upstream.status,
    headers: { 'Content-Type': upstreamType, 'Cache-Control': 'no-store' },
  });
}

export const POST = proxy;
