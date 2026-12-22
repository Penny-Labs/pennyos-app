export type CreditScore = { date: string, score: number, model: string, source: string }
export type CreditHistory = { version: number, scores: CreditScore[], reviewOn: string, dropThreshold: number }

export function scoreKey(point: Pick<CreditScore, 'source' | 'model'>) {
  return JSON.stringify([point.source.toLowerCase(), point.model.toLowerCase()])
}

export function scoreSeries(data: CreditHistory) {
  const groups = new Map<string, CreditScore[]>()
  for (const point of data.scores) {
    const key = scoreKey(point)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(point)
  }
  return Array.from(groups, ([key, scores]) => {
    scores.sort((a, b) => b.date.localeCompare(a.date))
    const current = scores[0]!
    const prior = scores[1]
    return {
      key, current, scores, prior, label: current.source + ' · ' + current.model,
      change: prior ? current.score - prior.score : null,
    }
  }).sort((a, b) => b.current.date.localeCompare(a.current.date))
}

export function creditAlerts(data: CreditHistory, now: string) {
  const alerts = []
  if (data.reviewOn && data.reviewOn <= now) alerts.push('Credit review due · ' + data.reviewOn)
  if (data.dropThreshold > 0) {
    for (const series of scoreSeries(data)) {
      if (series.change !== null && series.change <= -data.dropThreshold)
        alerts.push(series.label + ' · Down ' + Math.abs(series.change) + ' points since ' + series.prior!.date)
    }
  }
  return alerts
}
