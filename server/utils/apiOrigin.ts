import type { H3Event } from 'h3'

export function apiOrigin(event: H3Event) {
  const url = URL.parse(useRuntimeConfig(event).apiBaseUrl)
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password
    || url.pathname !== '/' || url.search || url.hash) return null
  return url
}
