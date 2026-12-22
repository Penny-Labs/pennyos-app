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
  brand('Ally Bank', 'ally', 'Ally'),
  brand('Amerant Bank', 'amerantbank'),
  brand('Ameris Bank', 'amerisbank'),
  brand('Axos Bank', 'axosbank', 'Axos'),
  brand('Banco Popular', 'popular'),
  brand('Bangor Savings Bank', 'bangor'),
  brand('Bank of Hope', 'bankofhope'),
  brand('Bar Harbor Bank & Trust', 'barharbor'),
  brand('CFG Bank', 'cfg'),
  brand('CIBC Bank USA', 'cibc', 'CIBC'),
  brand('Camden National Bank', 'camdennational'),
  brand('Cathay Bank', 'cathaybank'),
  brand('Chime', 'chime'),
  brand('Civic Federal Credit Union', 'civicfcu', 'Civic FCU'),
  brand('ConnectOne Bank', 'connectonebank'),
  brand('Customers Bank', 'customersbank'),
  brand('Delta Community Credit Union', 'deltacommunitycu'),
  brand('Dime Commercial Bank', 'dime'),
  brand('East West Bank', 'eastwestbank'),
  brand('Eastern Bank', 'easternbank'),
  brand('Emigrant Bank', 'emigrant'),
  brand('First Horizon Bank', 'firsthorizon', 'First Horizon'),
  brand('Forbright Bank', 'forbrightbank'),
  brand('Fulton Bank', 'fultonbank'),
  brand('Goldman Sachs Bank', 'goldmansachs', 'Goldman Sachs', 'Goldman Sachs Bank USA'),
  brand('Huntington Bank', 'huntington', 'The Huntington National Bank', 'Huntington National Bank'),
  brand('KeyBank', 'keybank', 'KeyBank National Association'),
  brand('Leader Bank', 'leaderbank'),
  brand('Marcus by Goldman Sachs', 'marcus', 'Marcus'),
  brand('Mid Penn Bank', 'midpennbank'),
  brand('NBT Bank', 'nbtbank'),
  brand('Northern Trust', 'northerntrust', 'The Northern Trust Company'),
  brand('Northfield Bank', 'enorthfield'),
  brand('Oriental Bank', 'orientalbank'),
  brand('Orrstown Bank', 'orrstown'),
  brand('PNC Bank', 'pnc', 'PNC', 'PNC Bank NA', 'PNC Bank National Association'),
  brand('Park National Bank', 'parknationalbank'),
  brand('Popular Bank', 'popularbank'),
  brand('Provident Bank', 'provident'),
  brand('Regions Bank', 'regions', 'Regions'),
  brand('Rockland Trust', 'rocklandtrust'),
  brand('Santander', 'santander', 'Santander Bank', 'Santander Bank NA'),
  brand('Shore United Bank', 'shoreunitedbank'),
  brand('SouthState Bank', 'southstatebank'),
  brand('Southern First Bank', 'southernfirst'),
  brand('State Street Bank', 'statestreet'),
  brand('TD Bank', 'td', 'TD', 'TD Bank NA', 'TD Bank USA', 'Toronto Dominion Bank', 'TD Bank National Association'),
  brand('Tompkins Community Bank', 'tompkinsbank'),
  brand('TowneBank', 'townebank'),
  brand('Truist', 'truist', 'Truist Bank'),
  brand('UBS Bank USA', 'ubs', 'UBS'),
  brand('UMB Bank', 'umb'),
  brand('Valley Bank', 'valley', 'Valley National Bank'),
  brand('WSFS Bank', 'wsfsbank', 'Wilmington Savings Fund Society'),
  brand('Webster Bank', 'websterbank'),
  brand('WesBanco Bank', 'wesbanco'),
]
const byName = new Map(brands.flatMap(brand => brand.keys.map(k => [k, brand] as const)))

export function institutionKeys(names: string[]) {
  return new Set(names.map(key))
}

export function institutionIcon(name: string, directory?: ReadonlySet<string>) {
  const normalized = key(name)
  const known = byName.get(normalized)
  if (known) return known.icon
  // Only complete public names can produce a directory ID. Never encode
  // arbitrary manual input, a hostname or a search term in an icon URL.
  if (directory?.has(normalized) && /^[a-z0-9]+$/.test(normalized)) return 'us-' + normalized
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
