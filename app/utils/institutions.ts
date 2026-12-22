import { bankThumbnails } from '../assets/banks/thumbnails.ts'

function key(name: string) {
  return name.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}

function brand(name: string, icon: string, ...aliases: string[]) {
  return { name, icon, keys: [name, ...aliases].map(key) }
}

// Only a complete name or known alias identifies a logo. Search can match fragments.
const brands = [
  brand('Chase', 'chase', 'Chase Bank', 'JPMorgan Chase', 'JPMorgan Chase Bank', 'JPMorgan Chase Bank NA', 'JPMorgan Chase Bank National Association'),
  brand('Wells Fargo', 'wells-fargo', 'Wells Fargo Bank', 'Wells Fargo Bank NA', 'Wells Fargo Bank National Association', 'Wells Fargo & Company'),
  brand('Bank of America', 'bank-of-america', 'BofA', 'BOA', 'Bank of America NA'),
  brand('Capital One', 'capital-one', 'Capital One Bank', 'Capital One 360', 'Capital One NA'),
  brand('Citibank', 'citibank', 'Citi', 'Citibank NA'),
  brand('U.S. Bank', 'u-s-bank', 'US Bancorp', 'US Bank National Association'),
  brand('American Express', 'american-express', 'Amex', 'American Express National Bank'),
  brand('Navy Federal Credit Union', 'navy-federal-credit-union', 'NFCU', 'Navy Federal'),
  brand('Charles Schwab', 'charles-schwab', 'Schwab', 'Charles Schwab Bank'),
  brand('Fidelity Investments', 'fidelity', 'Fidelity'),
  brand('Discover', 'discover-card', 'Discover Card', 'Discover Bank'),
  brand('Vanguard', 'vanguard'),
  brand('Axis Bank', 'axisbank'),
  brand('Barclays', 'barclays', 'Barclays Bank', 'Barclays Bank Delaware'),
  brand('CaixaBank', 'caixabank'),
  brand('Cash App', 'cashapp'),
  brand('Coinbase', 'coinbase'),
  brand('Commerzbank', 'commerzbank'),
  brand('Deutsche Bank', 'deutschebank'),
  brand('E*TRADE', 'e-trade'),
  brand('HDFC Bank', 'hdfcbank'),
  brand('HSBC', 'hsbc', 'HSBC Bank', 'HSBC Bank USA'),
  brand('ICICI Bank', 'icicibank'),
  brand('Interactive Brokers', 'interactive-brokers', 'IBKR'),
  brand('Klarna', 'klarna'),
  brand('M&T Bank', 'm-t-bank', 'M and T Bank', 'Manufacturers and Traders Trust Company'),
  brand('Monzo', 'monzo', 'Monzo Bank'),
  brand('N26', 'n26'),
  brand('Nubank', 'nubank'),
  brand('PayPal', 'paypal'),
  brand('Redstone Federal Credit Union', 'redstone-federal-credit-union', 'Redstone FCU'),
  brand('Revolut', 'revolut'),
  brand('Robinhood', 'robinhood'),
  brand('SoFi', 'sofi', 'SoFi Bank'),
  brand('Starling Bank', 'starlingbank'),
  brand('Stripe', 'stripe'),
  brand('USAA', 'usaa', 'USAA Federal Savings Bank'),
  brand('Venmo', 'venmo'),
  brand('Wise', 'wise', 'TransferWise'),
  ...bankThumbnails.map(entry => brand(...entry)),
]
const byName = new Map(brands.flatMap(brand => brand.keys.map(k => [k, brand] as const)))

export function institutionIcon(name: string) {
  return byName.get(key(name))?.icon
}

export function institutionInitials(name: string) {
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? []
  return words.slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase()
}

export function institutionIndex(saved: string[], directory: string[]) {
  const entries = new Map<string, { name: string, keys: string[] }>()
  for (const name of [...saved, ...brands.map(b => b.name), ...directory]) {
    const normalized = key(name)
    const known = byName.get(normalized)
    const id = known?.name ?? normalized
    if (normalized && !entries.has(id)) entries.set(id, { name, keys: known?.keys ?? [normalized] })
  }
  return [...entries.values()]
}

export function searchInstitutions(index: ReturnType<typeof institutionIndex>, query: string) {
  const limit = 10
  const value = key(query)
  if (!value) return query.trim() ? [] : index.slice(0, limit).map(entry => entry.name)

  const exact: string[] = []
  const starts: string[] = []
  const includes: string[] = []
  for (const { name, keys } of index) {
    if (keys.includes(value)) exact.push(name)
    else if (starts.length < limit && keys.some(k => k.startsWith(value))) starts.push(name)
    else if (includes.length < limit && keys.some(k => k.includes(value))) includes.push(name)
  }
  return [...exact, ...starts, ...includes].slice(0, limit)
}
