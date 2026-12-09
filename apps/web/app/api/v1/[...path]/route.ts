import { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = { params: { path: string[] } };

async function proxy(request: NextRequest, { params }: RouteContext): Promise<Response> {
  const upstreamBase = process.env.API_SERVER_URL?.trim().replace(/\/+$/, '');
  if (!upstreamBase) {
    return Response.json({ message: 'API_SERVER_URL is not configured on the web service.' }, { status: 503 });
  }

  let upstreamUrl: URL;
  try {
    upstreamUrl = new URL(upstreamBase);
    if (!['http:', 'https:'].includes(upstreamUrl.protocol)) throw new Error('Unsupported API protocol');
  } catch {
    return Response.json({ message: 'API_SERVER_URL must be a valid HTTP(S) origin.' }, { status: 503 });
  }

  const suffix = (params.path ?? []).map((part) => encodeURIComponent(part)).join('/');
  const target = new URL(`/api/v1/${suffix}${request.nextUrl.search}`, upstreamUrl);
  const headers = new Headers();
  for (const name of ['accept', 'authorization', 'content-type', 'x-request-id']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const method = request.method.toUpperCase();
  const hasBody = !['GET', 'HEAD'].includes(method);
  try {
    const upstream = await fetch(target, {
      method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(30_000),
    });
    const responseHeaders = new Headers();
    for (const name of ['content-type', 'content-disposition', 'cache-control', 'retry-after']) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch {
    return Response.json({ message: 'The EduMaster API could not be reached. Please try again.' }, { status: 502 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
