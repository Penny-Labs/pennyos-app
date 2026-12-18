const accounts = [
  { name: 'Checking', balance: 8400 },
  { name: 'Savings', balance: 18000 },
  { name: 'Investments', balance: 60000 },
]
const snapshotDate = '2026-06-30'
const debts = 26400
const assets = accounts.reduce((total, account) => total + account.balance, 0)
const netWorth = assets - debts
const income = 5200
const spending = 3950
const history = [
  { date: '2026-01-31', value: 48700 },
  { date: '2026-02-28', value: 50200 },
  { date: '2026-03-31', value: null },
  { date: '2026-04-30', value: 56200 },
  { date: '2026-05-31', value: 58400 },
  { date: snapshotDate, value: netWorth },
]

console.assert(netWorth === 60000, 'The sample account balances and debt should reconcile to $60,000.')
console.assert(income - spending === 1250, 'Sample income and spending should reconcile to $1,250.')

const byId = id => document.getElementById(id)
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const signedMoney = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0, signDisplay: 'exceptZero' })
const longDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' })
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const dateValue = date => new Date(`${date}T00:00:00Z`)

byId('net-worth-value').textContent = money.format(netWorth)
byId('assets-value').textContent = money.format(assets)
byId('debts-value').textContent = money.format(debts)
byId('income-value').textContent = money.format(income)
byId('spending-value').textContent = money.format(spending)
byId('cash-flow-net-value').textContent = signedMoney.format(income - spending)

for (const dateElement of document.querySelectorAll('[data-snapshot-date]')) {
  dateElement.dateTime = snapshotDate
  dateElement.textContent = longDate.format(dateValue(snapshotDate))
}

byId('cash-flow-period').textContent = longDate.formatRange(dateValue('2026-06-01'), dateValue(snapshotDate))
const cashFlowScale = Math.max(income, spending)
byId('income-bar').style.width = `${100 * income / cashFlowScale}%`
byId('spending-bar').style.width = `${100 * spending / cashFlowScale}%`

function addTableRow(tableBody, label, value) {
  const row = tableBody.insertRow()
  const heading = document.createElement('th')
  heading.scope = 'row'
  heading.textContent = label
  row.append(heading)
  row.insertCell().textContent = value
}

for (const account of accounts) {
  addTableRow(byId('account-rows'), account.name, money.format(account.balance))
}
for (const point of history) {
  const value = point.value === null ? 'Unavailable' : money.format(point.value)
  addTableRow(byId('history-rows'), longDate.format(dateValue(point.date)), value)
}

const chart = byId('history-chart')

function drawHistory() {
  const { width, height } = chart.getBoundingClientRect()
  if (!width || !height) return

  const resolution = window.devicePixelRatio
  chart.width = Math.round(width * resolution)
  chart.height = Math.round(height * resolution)
  const drawing = chart.getContext('2d')
  drawing.scale(resolution, resolution)

  const colors = getComputedStyle(document.documentElement)
  const left = 38
  const right = width - 16
  const top = 13
  const bottom = height - 24
  const firstDate = dateValue(history[0].date).getTime()
  const lastDate = dateValue(snapshotDate).getTime()
  const positionX = date => left + (right - left) * (dateValue(date).getTime() - firstDate) / (lastDate - firstDate)
  const positionY = value => bottom - (bottom - top) * (value - 45000) / 15000

  drawing.font = '12px system-ui, sans-serif'
  drawing.fillStyle = colors.getPropertyValue('--muted')
  drawing.strokeStyle = colors.getPropertyValue('--line')
  drawing.textBaseline = 'middle'
  for (const tick of [45000, 50000, 55000, 60000]) {
    const y = positionY(tick)
    drawing.fillText(`$${tick / 1000}k`, 0, y)
    drawing.beginPath()
    drawing.moveTo(left, y)
    drawing.lineTo(right, y)
    drawing.stroke()
  }

  const labelIndices = width < 500 ? [0, 2, 5] : [0, 1, 2, 3, 4, 5]
  for (const index of labelIndices) {
    const date = history[index].date
    drawing.textAlign = index === 0 ? 'left' : index === history.length - 1 ? 'right' : 'center'
    drawing.fillText(shortDate.format(dateValue(date)), positionX(date), height - 8)
  }

  drawing.strokeStyle = colors.getPropertyValue('--penny-green')
  drawing.fillStyle = drawing.strokeStyle
  drawing.lineWidth = 2.5
  drawing.beginPath()
  let segmentStarted = false
  for (const point of history) {
    if (point.value === null) {
      segmentStarted = false
      continue
    }
    const x = positionX(point.date)
    const y = positionY(point.value)
    if (segmentStarted) drawing.lineTo(x, y)
    else drawing.moveTo(x, y)
    segmentStarted = true
  }
  drawing.stroke()

  for (const point of history) {
    if (point.value === null) continue
    drawing.beginPath()
    drawing.arc(positionX(point.date), positionY(point.value), 3, 0, Math.PI * 2)
    drawing.fill()
  }
}

new ResizeObserver(drawHistory).observe(chart)

const features = { household: false, business: false }
const titles = { personal: 'Personal', settings: 'Settings', household: 'Household', business: 'Business' }
const menu = document.querySelector('.mobile-menu')
const pageTitle = byId('page-title')
const routeLinks = document.querySelectorAll('[data-route]')
const featureSwitches = document.querySelectorAll('[data-feature]')
const dialog = byId('feature-dialog')
const feedback = document.querySelector('.settings-feedback')
let activeSwitch = null

function showRoute(moveFocus = false) {
  const requested = window.location.hash.slice(1)
  if (requested === 'main') return

  let route = 'personal'
  if (Object.hasOwn(titles, requested) && features[requested] !== false) route = requested

  byId('personal-view').hidden = route !== 'personal'
  byId('settings-view').hidden = route !== 'settings'
  byId('other-view').hidden = !features[route]
  pageTitle.textContent = titles[route]
  for (const link of routeLinks) {
    link.hidden = features[link.dataset.route] === false
    if (link.dataset.route === route) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }

  if (moveFocus) pageTitle.focus()
}

for (const link of routeLinks) {
  link.addEventListener('click', () => {
    if (menu.open) {
      menu.open = false
      pageTitle.focus()
    }
  })
}

menu.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false
    menu.querySelector('summary').focus()
  }
})

for (const control of featureSwitches) {
  control.addEventListener('click', () => {
    activeSwitch = control
    const feature = control.dataset.feature
    const action = features[feature] ? 'Turn off' : 'Turn on'
    byId('dialog-title').textContent = `${action} ${titles[feature]}?`
    byId('dialog-description').textContent = features[feature]
      ? `${titles[feature]} will be removed from workspace navigation in this preview.`
      : `${titles[feature]} will appear in workspace navigation in this preview.`
    byId('confirm-feature').textContent = action
    control.focus()
    dialog.showModal()
  })
}

dialog.addEventListener('submit', event => {
  if (event.submitter?.value !== 'confirm' || !activeSwitch) return

  const feature = activeSwitch.dataset.feature
  const enabled = !features[feature]
  features[feature] = enabled
  activeSwitch.setAttribute('aria-checked', String(enabled))
  activeSwitch.querySelector('.switch-state').textContent = enabled ? 'On' : 'Off'
  feedback.textContent = `${titles[feature]} is ${enabled ? 'on' : 'off'} in this preview.`
  showRoute()
})

window.addEventListener('hashchange', () => showRoute(true))
showRoute()
