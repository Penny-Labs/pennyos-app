import { monthRange } from './planning.ts'
import { magnitude } from './ledger.ts'

export type Assumptions = {
  cash: bigint, buffer: bigint, income: bigint, fixed: bigint, variable: bigint, trading: bigint,
  months: number, volatility: number, start: string
}
export const scenarios = {
  base: { name: 'Base', income: 100, expenses: 100, trading: 100 },
  optimistic: { name: 'Optimistic', income: 105, expenses: 95, trading: 135 },
  stress: { name: 'Stress', income: 90, expenses: 115, trading: -40 },
}
export type Scenario = keyof typeof scenarios
export type Projection = {
  date: string, base: bigint, optimistic: bigint, stress: bigint, buffer: bigint,
  p10: bigint, p25: bigint, p50: bigint, p75: bigint, p90: bigint
}

function scale(value: bigint, percent: number) {
  const product = value * BigInt(Math.round(percent * 100))
  return (product + (product < 0n ? -5000n : 5000n)) / 10000n
}

export function monthlyDrivers(input: Assumptions, scenario: Scenario) {
  const rates = scenarios[scenario]
  const income = scale(input.income, rates.income)
  const expenses = scale(input.fixed + input.variable, rates.expenses)
  const trading = input.trading >= 0n
    ? scale(input.trading, rates.trading)
    : scale(input.trading, { base: 100, optimistic: 65, stress: 140 }[scenario])
  return { income, expenses, trading, net: income - expenses + trading }
}

// Repeat the same sample for each set of assumptions. Changes to the
// chart then come from editing the model, not resampling the shocks.
function samples() {
  let seed = 202612
  return () => {
    let sum = 0
    for (let i = 0; i < 12; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      sum += seed / 4294967296
    }
    return sum - 6
  }
}

export function project(input: Assumptions) {
  const runs = 500
  const sample = samples()
  const paths = Array.from({ length: runs }, () => ({ balance: input.cash, breached: input.cash < input.buffer }))
  const results: Projection[] = []
  const net = monthlyDrivers(input, 'base').net
  const best = monthlyDrivers(input, 'optimistic').net
  const stress = monthlyDrivers(input, 'stress').net
  for (let step = 0; step <= input.months; step++) {
    if (step) {
      for (const path of paths) {
        const income = scale(input.income, 100 + 4 * sample())
        const variable = scale(input.variable, 100 + 8 * sample())
        const trading = input.trading + scale(magnitude(input.trading), input.volatility * sample())
        path.balance += income - input.fixed - variable + trading
        if (path.balance < input.buffer) path.breached = true
      }
    }
    const sorted = paths.map(p => p.balance).sort((a, b) => Number(a - b))
    const n = BigInt(step)
    results.push({
      date: step ? monthRange(input.start, step).through : input.start,
      base: input.cash + net * n, optimistic: input.cash + best * n, stress: input.cash + stress * n, buffer: input.buffer,
      p10: sorted[49]!, p25: sorted[124]!, p50: (sorted[249]! + sorted[250]!) / 2n, p75: sorted[374]!, p90: sorted[449]!,
    })
  }
  const breached = paths.filter(p => p.breached).length
  const runway = results.findIndex(point => point.base < input.buffer)
  return { results, net, breached, runs, runway }
}
