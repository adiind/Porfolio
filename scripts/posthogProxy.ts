/**
 * First-party PostHog reverse proxy for Cloudflare Workers.
 *
 * Mounted under `/_m/` (a neutral prefix avoided by common ad-blocker filter lists):
 * - `GET  /_m/cfg`        -> public runtime config (`{ enabled, key, region, apiHost, uiHost }`)
 * - `GET  /_m/static/*`   -> PostHog static assets (`{us|eu}-assets.i.posthog.com`), edge-cached
 * - `ANY  /_m/*`          -> PostHog ingestion/flags/replay (`{us|eu}.i.posthog.com`), streamed
 *
 * Security & runtime invariants:
 * - Upstream hosts are strictly selected from an allowlist (never user-controlled).
 * - Request bodies are streamed directly without buffering (`request.body`).
 * - Incoming `Cookie` / `Authorization` headers are stripped before forwarding to PostHog.
 * - Client IP (`CF-Connecting-IP`) is forwarded via `X-Forwarded-For` for accurate geolocation.
 */

export const POSTHOG_PROXY_PREFIX = '/_m';

export type PostHogRegion = 'us' | 'eu';

export interface PostHogProxyEnv {
  POSTHOG_KEY?: string;
  POSTHOG_REGION?: string;
}

export interface PostHogHosts {
  region: PostHogRegion;
  apiHost: string;
  assetsHost: string;
  uiHost: string;
}

export interface ResolvedProxyTarget {
  kind: 'config' | 'static' | 'api';
  upstreamUrl?: string;
  hosts: PostHogHosts;
}

export function resolvePostHogHosts(rawRegion?: string): PostHogHosts {
  const region: PostHogRegion = rawRegion?.trim().toLowerCase() === 'eu' ? 'eu' : 'us';
  return {
    region,
    apiHost: `${region}.i.posthog.com`,
    assetsHost: `${region}-assets.i.posthog.com`,
    uiHost: `https://${region}.posthog.com`,
  };
}

export function isPostHogProxyPath(pathname: string): boolean {
  return pathname === POSTHOG_PROXY_PREFIX || pathname.startsWith(`${POSTHOG_PROXY_PREFIX}/`);
}

export function resolveProxyTarget(url: URL, rawRegion?: string): ResolvedProxyTarget | null {
  if (!isPostHogProxyPath(url.pathname)) return null;
  const hosts = resolvePostHogHosts(rawRegion);
  const subPath = url.pathname.slice(POSTHOG_PROXY_PREFIX.length) || '/';

  if (subPath === '/cfg' || subPath === '/cfg/') {
    return { kind: 'config', hosts };
  }

  // Reject path traversal attempts cleanly (raw or percent-encoded).
  let decodedSubPath = subPath;
  try {
    decodedSubPath = decodeURIComponent(subPath);
  } catch {
    return null;
  }
  if (subPath.includes('..') || decodedSubPath.includes('..')) return null;

  // PostHog's own proxy guide sends both its scripts and its per-project remote config to the assets host.
  const isStatic = subPath.startsWith('/static/') || subPath.startsWith('/array/');
  const targetHost = isStatic ? hosts.assetsHost : hosts.apiHost;
  const upstream = new URL(`https://${targetHost}${subPath}`);
  upstream.search = url.search;

  return {
    kind: isStatic ? 'static' : 'api',
    upstreamUrl: upstream.toString(),
    hosts,
  };
}

export function buildConfigPayload(env: PostHogProxyEnv) {
  const hosts = resolvePostHogHosts(env.POSTHOG_REGION);
  const key = (env.POSTHOG_KEY ?? '').trim();
  return {
    enabled: key.length > 0,
    key,
    region: hosts.region,
    apiHost: POSTHOG_PROXY_PREFIX,
    uiHost: hosts.uiHost,
  };
}

function forwardHeaders(request: Request, isStatic: boolean): Headers {
  const headers = new Headers();
  const passthrough = isStatic
    ? ['accept', 'accept-encoding', 'if-none-match', 'if-modified-since', 'user-agent']
    : ['accept', 'accept-encoding', 'content-type', 'content-encoding', 'origin', 'referer', 'user-agent'];

  for (const name of passthrough) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  if (!isStatic) {
    const clientIp = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for');
    if (clientIp) {
      headers.set('x-forwarded-for', clientIp);
      headers.set('x-real-ip', clientIp);
    }
  }
  return headers;
}

function cleanResponseHeaders(upstream: Response, isStatic: boolean): Headers {
  const headers = new Headers(upstream.headers);
  headers.delete('set-cookie');
  headers.delete('x-powered-by');
  if (isStatic && upstream.status === 200) {
    if (!headers.has('cache-control')) {
      headers.set('cache-control', 'public, max-age=86400');
    }
  } else {
    headers.set('cache-control', 'no-store');
  }
  return headers;
}

interface CacheContext {
  waitUntil(promise: Promise<unknown>): void;
}

export async function handlePostHogProxy(
  request: Request,
  env: PostHogProxyEnv,
  ctx?: CacheContext,
): Promise<Response | null> {
  const url = new URL(request.url);
  if (!isPostHogProxyPath(url.pathname)) return null;

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'access-control-allow-origin': url.origin,
        'access-control-allow-methods': 'GET, POST, HEAD, OPTIONS',
        'access-control-allow-headers': 'content-type, content-encoding',
        'access-control-max-age': '86400',
      },
    });
  }

  if (!['GET', 'POST', 'HEAD'].includes(request.method)) {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const target = resolveProxyTarget(url, env.POSTHOG_REGION);
  if (!target) {
    return new Response('Bad Request', { status: 400 });
  }

  if (target.kind === 'config') {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405 });
    }
    const payload = buildConfigPayload(env);
    return new Response(request.method === 'HEAD' ? null : JSON.stringify(payload), {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'public, max-age=300',
      },
    });
  }

  const isStatic = target.kind === 'static';
  const cacheStorage = typeof caches !== 'undefined' ? (caches as unknown as { default?: Cache }).default : undefined;

  if (isStatic && request.method === 'GET' && cacheStorage) {
    const cached = await cacheStorage.match(request);
    if (cached) return cached;
  }

  const upstreamRequest = new Request(target.upstreamUrl!, {
    method: request.method,
    headers: forwardHeaders(request, isStatic),
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
    redirect: 'follow',
  });

  const upstreamResponse = await fetch(upstreamRequest);
  const response = new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: cleanResponseHeaders(upstreamResponse, isStatic),
  });

  if (isStatic && request.method === 'GET' && upstreamResponse.status === 200 && cacheStorage && ctx) {
    ctx.waitUntil(cacheStorage.put(request, response.clone()));
  }

  return response;
}
