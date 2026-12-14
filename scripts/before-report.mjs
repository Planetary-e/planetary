const count = (rows, condition) => rows.filter(condition).length
const fraction = (n, d) => d ? n / d : null

export function summarize(rows, names) {
  const groups = [...Map.groupBy(rows, r => r.group).values()]
  const pairs = groups.filter(g => g.length === 2)
  const empty = count(rows, r => !r.expected.length)
  const positives = rows.reduce((sum, r) => sum + r.expected.length, 0)
  const total = { requests: rows.length, openings: groups.length, pairs: pairs.length, empty, positives }
  for (const arm of names) {
    const correct = r => r.expected.includes(r[arm].id)
    const tp = count(rows, correct)
    const fp = count(rows, r => r[arm].id !== null) - tp
    const fn = positives - tp
    const calls = groups.map(g => g[0][arm].ms).filter(ms => ms !== undefined).sort((a, b) => a - b)
    const percentile = p => calls.length ? Math.round(calls[Math.ceil(p * calls.length) - 1]) : null
    total[arm] = {
      asked: count(rows, r => r[arm].asked), retrieved: count(rows, r => r[arm].retrieved),
      gained: count(rows, r => !r.baseline.retrieved && r[arm].retrieved),
      lost: count(rows, r => r.baseline.retrieved && !r[arm].retrieved),
      tp, fp, fn, precision: fraction(tp, tp + fp), recall: fraction(tp, positives),
      f1: fraction(2 * tp, 2 * tp + fp + fn),
      abstainedCorrectly: count(rows, r => !r.expected.length && r[arm].id === null),
      unanswered: count(rows, r => r.expected.length && r[arm].id === null),
      resolved: count(pairs, group => group.every(r => r.expected.length ? correct(r) : r[arm].id === null)),
      calls: calls.length, failures: count(groups, g => g[0][arm].failed),
      failedRows: count(rows, r => r[arm].failed),
      median: percentile(0.5), p95: percentile(0.95),
      decisions: Object.fromEntries([...('ABCDS')].map(code => [code, count(rows, r => r[arm].code === code)]))
    }
  }
  return total
}

export function qualifies({ baseline, always }, model) {
  return baseline.precision !== null && model.precision !== null && model.retrieved > baseline.retrieved && model.f1 > baseline.f1 &&
    model.precision >= baseline.precision - 0.02 && model.abstainedCorrectly >= baseline.abstainedCorrectly &&
    model.asked <= baseline.asked * 0.9 && model.tp >= always.tp * 0.9 &&
    model.calls > 0 && model.failures <= 0.01 * model.calls
}
