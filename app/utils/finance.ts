import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import type { Workspace } from './client'
import type { FinancialPlan } from './planning'

export const kinds = {
  bank: 'Bank', card: 'Credit card', loan: 'Loan', brokerage: 'Brokerage', retirement: 'Retirement',
  hsa: 'HSA', property: 'Property', asset: 'Other asset', liability: 'Other liability', ownership: 'Ownership stake',
}
export interface Business { id: string, name: string, ownershipPercent: string | null }
export type Kind = keyof typeof kinds
export type Owner = 'personal' | 'joint' | 'household' | 'business'
export type SourceField = 'balance' | 'activity' | 'holdings' | 'basis'
export interface AccountSource {
  id: string
  label: string
  reference: string
  verified: boolean
  fields: SourceField[]
}
export interface Position {
  symbol: string
  quantity: string
  value: string | null
  basis: string | null
}
interface Observation { sourceId: string, date: string, observedAt: string }
export interface AccountInput {
  name: string
  institution?: string
  kind: Kind
  currency: string
  owner: Owner
  businessId?: string
  included: boolean
  embeddedIn?: string
  method: 'reported' | 'components'
}
export interface Account extends AccountInput {
  id: string
  mode: 'actual' | 'fixture'
  capabilities: { debt: boolean, holdings: boolean, activity: boolean }
  sources: AccountSource[]
  balance: string | null
  effective: string
  valueSource: string
  stale: boolean
  positions: Position[] | null
  positionsDate: string
}
export interface AccountDetail extends Account {
  valuations: (Observation & { amount: string | null })[]
  statements: (Observation & { positions: Position[] })[]
}

export const todayUTC = () => new Date().toISOString().slice(0, 10)

// Preserve every digit of the API amount, even beyond Number.MAX_SAFE_INTEGER.
export function cash(value: string | null, currency = 'USD') {
  if (value === null) return 'Unknown'
  const [whole = '0', cents = '00'] = value.split('.')
  const integer = whole === '-0' ? -0 : BigInt(whole)
  const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency })
  return formatter.formatToParts(integer).map(part => part.type === 'fraction' ? cents.padEnd(2, '0') : part.value).join('')
}

export function accountLabel(account: Pick<AccountInput, 'name' | 'institution'>) {
  return account.institution ? account.name + ' · ' + account.institution : account.name
}

export function sourceName(a: Account, id: string) {
  return a.sources.find(s => s.id === id)?.label ?? 'Unknown source'
}

export function bookLink(workspace: string, query: LocationQuery, page: string, params: LocationQueryRaw = {}) {
  return {
    path: '/',
    query: {
      workspace, page, mode: query.mode, views: query.views,
      from: query.from, through: query.through, accounts: query.accounts, ...params,
    },
  }
}

export function createBook(workspace: Workspace, refreshAccess: (error: ApiError) => void) {
  const route = useRoute()
  const router = useRouter()
  const query = route.query
  const mode = query.mode === 'fixture' ? 'fixture' : 'actual'
  const views = String(query.views || 'personal')
  const accounts = ref<Account[]>([])
  const byId = computed(() => new Map(accounts.value.map(a => [a.id, a])))
  const businesses = ref<Business[]>([])
  const selected = views.split(',')
  function accountName(id: string) {
    const account = byId.value.get(id)
    return account ? accountLabel(account) : ''
  }
  function ownerName(account: AccountInput) {
    if (account.owner === 'joint') return 'Joint · Personal and Household'
    if (!account.businessId) return account.owner === 'personal' ? 'Personal' : 'Household'
    const name = businesses.value.find(item => item.id === account.businessId)?.name
    return account.kind === 'ownership' ? 'Personal stake in ' + name : name
  }
  const controller = new AbortController()
  onScopeDispose(() => controller.abort())

  function link(page: string, params: LocationQueryRaw = {}) {
    return bookLink(workspace.workspaceId, query, page, params)
  }
  async function go(page: string, params: LocationQueryRaw = {}) {
    if (!controller.signal.aborted) await router.push(link(page, params))
  }
  async function request<T>(path: string, body?: object, method?: 'PUT' | 'PATCH' | 'DELETE', params: Record<string, string> = {}, signal?: AbortSignal) {
    const search = new URLSearchParams({ mode, views, ...params })
    try {
      return await api<T>('workspaces/' + workspace.workspaceId + '/finance/' + path + '?' + search, {
        method, body, signal: signal ? AbortSignal.any([controller.signal, signal]) : controller.signal,
      })
    }
    catch (e) {
      if (!controller.signal.aborted && e instanceof ApiError && [401, 403].includes(e.status)) refreshAccess(e)
      throw e
    }
  }

  // Editors on a single screen share one optional category and tag lookup.
  let choices: Promise<FinancialPlan | undefined> | undefined
  function planningChoices() {
    return choices ??= request<FinancialPlan>('planning').catch(() => undefined)
  }
  return { workspace, mode, views, accounts, byId, accountName, link, go, request, businesses, selected, ownerName, planningChoices }
}

export type Book = ReturnType<typeof createBook>
export const bookKey: InjectionKey<Book> = Symbol('Workspace finances')
export function useBook() {
  return inject(bookKey)!
}
