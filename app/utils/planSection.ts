// FinanceRoot remounts on every scope change, so no draft crosses views.
export function usePlanSection<T extends { version: number }>(path: string) {
  const book = useBook()
  const data = shallowRef<T>()
  const busy = ref(false)
  const error = ref('')
  const stale = ref(false)
  async function request(draft?: T) {
    if (busy.value || (draft && stale.value)) return false
    busy.value = true
    error.value = ''
    try {
      data.value = await book.request<T>(path, draft, draft ? 'PUT' : undefined)
      stale.value = false
      return true
    }
    catch (e) {
      stale.value = e instanceof ApiError && e.status === 409
      error.value = messageFor(e)
      return false
    }
    finally {
      busy.value = false
    }
  }
  return { data, busy, error, stale, load: () => request(), save: (draft: T) => request(draft) }
}
