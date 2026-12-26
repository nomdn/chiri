/**
 * Single Cloudflare Worker for the blog + live status proxy.
 *
 * - Static assets (dist/) are served by Cloudflare Workers Static Assets via
 *   the ASSETS binding in wrangler.toml.
 * - /status-api/<slug> and /status-api/heartbeat/<slug> are proxied to the
 *   Uptime Kuma public status-page API with CORS disabled-by-default headers
 *   so the blog can show live status on the same origin (no iframe, no build
 *   snapshot, no cross-origin Worker URL needed).
 *
 * Paths allowed to the proxy are whitelisted so this never becomes an open proxy.
 */

const DEFAULT_ORIGIN = 'https://status.wsmdn.top'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff'
}

function isProxyPath(pathname) {
  return pathname.startsWith('/status-api/') || pathname.startsWith('/api/status-page/')
}

function normalizePath(pathname) {
  let path = pathname
  if (path.startsWith('/status-api/')) {
    path = '/api/status-page/' + path.slice('/status-api/'.length)
  }
  if (!/^\/api\/status-page\/(?:heartbeat\/)?[A-Za-z0-9_-]+$/.test(path)) {
    return null
  }
  return path
}

function withCors(response) {
  const headers = new Headers(response.headers)
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value)
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  })
}

function errorResponse(message, status) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS
    }
  })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (!isProxyPath(url.pathname)) {
      return env.ASSETS.fetch(request)
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS })
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return errorResponse('Method not allowed', 405)
    }

    const path = normalizePath(url.pathname)
    if (!path) {
      return errorResponse('Not found', 404)
    }

    const origin = (env.UPTIME_KUMA_ORIGIN || DEFAULT_ORIGIN).replace(/\/+$/, '')
    const upstreamUrl = `${origin}${path}`

    try {
      const upstream = await fetch(upstreamUrl, {
        method: request.method,
        headers: { 'User-Agent': 'Chiri-Status-Proxy', Accept: 'application/json' },
        cf: { cacheTtl: 0 }
      })
      return withCors(upstream)
    } catch {
      return errorResponse('Status upstream unavailable', 502)
    }
  }
}
