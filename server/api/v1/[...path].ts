import { Writable } from 'node:stream'

// Forward only PennyOS JSON and raster bank icons. Never forward arbitrary browser cookies,
// host headers, redirects, or an upstream error page to the other side.
export default defineEventHandler(async (event) => {
  setResponseHeaders(event, { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' })
  function fail(status: number, code: string) {
    setResponseStatus(event, status)
    return { code }
  }

  const origin = apiOrigin(event)
  if (!origin) return fail(503, 'unavailable')
  const url = getRequestURL(event)
  if (!/^\/api\/v1\/(auth|workspaces)(\/[a-zA-Z0-9_-]+)*$/.test(url.pathname))
    return fail(404, 'not_found')
  const method = event.method
  if (!['GET', 'POST', 'PUT', 'DELETE', 'PATCH'].includes(method))
    return fail(405, 'invalid_request')
  const site = getRequestHeader(event, 'sec-fetch-site')
  if (site && !['same-origin', 'none'].includes(site)) return fail(403, 'invalid_request_origin')
  // Cross-origin forms cannot add this header, and this route never grants CORS.
  if (method !== 'GET' && getRequestHeader(event, 'x-pennyos') !== '1')
    return fail(403, 'invalid_request_origin')

  const icon = method === 'GET' && /^\/api\/v1\/workspaces\/[a-f0-9-]+\/finance\/institutions\/[a-z0-9-]+\/icon$/.test(url.pathname)
  const headers = new Headers({ accept: icon ? 'image/*' : 'application/json' })
  const session = getCookie(event, 'pennyos_session')
  if (session && /^[a-zA-Z0-9_-]+$/.test(session)) headers.set('cookie', 'pennyos_session=' + session)
  const requestOrigin = getRequestHeader(event, 'origin')
  if (requestOrigin) headers.set('origin', requestOrigin)
  const target = new URL(url.pathname.slice(4), origin)
  target.search = url.search

  let body: string | undefined
  if (method !== 'GET' && method !== 'DELETE') {
    const length = Number(getRequestHeader(event, 'content-length'))
    if (!Number.isSafeInteger(length) || length < 0 || length > 2 * 1024 * 1024)
      return fail(413, 'request_too_large')
    if (getRequestHeader(event, 'content-type')?.split(';')[0] !== 'application/json')
      return fail(415, 'invalid_request')
    headers.set('content-type', 'application/json')
    body = await readRawBody(event)
  }
  // A completed upload can take longer than a regular request to check
  // or apply. Cancel work on disconnect while keeping the normal timeout
  // for individual upload parts and all unrelated requests.
  const statement = (method === 'PUT' && /\/finance\/rules\/[^/]+$/.test(url.pathname))
    || (method === 'POST' && /\/finance\/(?:accounts\/[^/]+\/imports(?:\/(?:inspect|mappings))?|imports\/[^/]+\/apply|rules(?:\/test)?)$/.test(url.pathname))
  const activity = method === 'GET' && url.pathname.endsWith('/finance/activity')
  const connection = new AbortController()
  const disconnected = () => connection.abort()
  if (statement || activity || icon) event.node.res.once('close', disconnected)
  const signal = statement ? connection.signal : AbortSignal.any([connection.signal, AbortSignal.timeout(30000)])
  try {
    const response = await fetch(target, { method, headers, body, redirect: 'error', signal })
    for (const cookie of response.headers.getSetCookie()) {
      if (cookie.startsWith('pennyos_session=')) appendResponseHeader(event, 'set-cookie', cookie)
    }
    if (response.status === 204) return sendNoContent(event)
    const type = response.headers.get('content-type')?.split(';')[0]
    if (icon && response.status === 200 && response.body && type && ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/x-icon'].includes(type)) {
      setResponseHeaders(event, { 'content-type': type, 'cross-origin-resource-policy': 'same-origin' })
      await response.body.pipeTo(Writable.toWeb(event.node.res))
      return
    }
    if (type !== 'application/json') {
      await response.body?.cancel()
      return fail(502, 'unavailable')
    }
    // The selected period can span years. Let the browser parse the report
    // once, with backpressure from the client all the way to the API.
    if (activity && response.status === 200 && response.body) {
      setResponseHeader(event, 'content-type', 'application/json')
      await response.body.pipeTo(Writable.toWeb(event.node.res))
      return
    }
    const payload = await response.json()
    setResponseStatus(event, response.status)
    return payload
  }
  catch {
    // A partial report must end as a failed read, never with a JSON error appended.
    if (event.node.res.headersSent || event.node.res.destroyed) {
      event.node.res.destroy()
      return
    }
    return fail(503, 'unavailable')
  }
  finally {
    if (statement || activity || icon) event.node.res.off('close', disconnected)
  }
})
