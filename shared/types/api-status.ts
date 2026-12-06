export type ApiStatus =
  | 'ready'
  | 'not-ready'
  | 'not-configured'
  | 'timed-out'
  | 'unavailable'
  | 'unexpected-response'

export interface ApiStatusResponse {
  status: ApiStatus
}
