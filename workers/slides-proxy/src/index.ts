const SLIDE_ID_PATTERN = /^[a-zA-Z0-9_-]{10,120}$/

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
} as const

function jsonResponse(body: Record<string, string>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS })
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return jsonResponse({ error: '허용되지 않은 요청 방식입니다.' }, 405)
    }

    const url = new URL(request.url)
    if (url.pathname !== '/pdf') {
      return jsonResponse({ error: '요청 경로를 찾을 수 없습니다.' }, 404)
    }

    const id = url.searchParams.get('id')?.trim() ?? ''
    if (!SLIDE_ID_PATTERN.test(id)) {
      return jsonResponse({ error: '올바른 구글 슬라이드 ID가 아닙니다.' }, 400)
    }

    const hasCacheBuster = Boolean(url.searchParams.get('t'))
    const upstreamUrl = `https://docs.google.com/presentation/d/${id}/export/pdf`

    let upstream: Response
    try {
      upstream = await fetch(upstreamUrl, {
        method: 'GET',
        redirect: 'follow',
        cf: hasCacheBuster ? { cacheTtl: 0, cacheEverything: false } : { cacheTtl: 60, cacheEverything: true },
      } as RequestInit)
    } catch {
      return jsonResponse({ error: '구글 슬라이드를 불러오지 못했습니다.' }, 502)
    }

    const contentType = (upstream.headers.get('content-type') ?? '').toLowerCase()
    if (!upstream.ok || !contentType.includes('application/pdf')) {
      return jsonResponse({ error: '슬라이드가 공개되어 있지 않습니다.' }, 403)
    }

    const headers = new Headers(CORS_HEADERS)
    headers.set('Content-Type', 'application/pdf')
    headers.set('Cache-Control', hasCacheBuster ? 'no-store' : 'public, max-age=60')
    const contentLength = upstream.headers.get('content-length')
    if (contentLength) {
      headers.set('Content-Length', contentLength)
    }

    if (request.method === 'HEAD') {
      await upstream.body?.cancel()
      return new Response(null, { status: 200, headers })
    }

    return new Response(upstream.body, { status: 200, headers })
  },
}
