// Only static public names are shared. Saved accounts and search results
// stay in the active workspace, and artwork never enters application state.
const directory = shallowRef<{ names: string[], keys: Set<string> }>()
let loading: Promise<void> | undefined

export function useInstitutionDirectory() {
  function load() {
    if (!import.meta.client || directory.value) return
    loading ??= import('~/assets/banks/us.txt?raw').then(({ default: source }) => {
      const names = source.trim().split('\n')
      directory.value = { names, keys: institutionKeys(names) }
    }).catch(() => {
      // A future visit may retry. Manual entry and common aliases still work.
      loading = undefined
    })
    return loading
  }

  return { directory, load }
}
