import type { ApiStatus, ApiStatusResponse } from '#shared/types/api-status'

export default defineEventHandler(async (event): Promise<ApiStatusResponse> => {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const { apiBaseUrl } = useRuntimeConfig(event)
  const url = URL.parse(apiBaseUrl)
  const isOrigin = url && ['http:', 'https:'].includes(url.protocol)
    && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash
  if (!isOrigin) {
    return { status: 'not-configured' }
  }

  return { status: await checkReadiness(new URL('/readyz', url)) }
})

async function checkReadiness(url: URL): Promise<ApiStatus> {
  const signal = AbortSignal.timeout(3000)
  try {
    const response = await fetch(url, { signal, redirect: 'manual' })
    const isPlainText = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() === 'text/plain'
    if (!isPlainText || (response.status !== 200 && response.status !== 503)) {
      await response.body?.cancel()
      return 'unexpected-response'
    }

    const body = await response.text()
    if (response.status === 200 && body === 'OK') return 'ready'
    if (response.status === 503 && body === 'NOT READY') return 'not-ready'
    return 'unexpected-response'
  } catch {
    return signal.aborted ? 'timed-out' : 'unavailable'
  }
}
