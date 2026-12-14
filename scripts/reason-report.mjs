const count = (rows, condition) => rows.filter(condition).length
const rate = (n, d) => d ? n / d : null
const correct = (r, arm) => r.expected.length ? r.expected.includes(r[arm]) : r[arm] === null
function latency(values) {
  values.sort((a, b) => a - b)
  const percentile = p => values.length ? values[Math.ceil(values.length * p) - 1] : null
  return { median: percentile(0.5), p95: percentile(0.95) }
}

export function report(rows) {
  const pairs = [...Map.groupBy(rows, r => r.group).values()].filter(g => g.length === 2)
  const positives = rows.reduce((sum, r) => sum + r.expected.length, 0)
  const calls = rows.filter(r => r.ms !== undefined)
  const total = {
    requests: rows.length, pairs: pairs.length, positives, empty: count(rows, r => !r.expected.length),
    asked: count(rows, r => r.asked), missing: count(rows, r => r.expected.length && !r.retrieved),
    screenedOut: count(rows, r => r.retrieved && !r.available),
    topFiveLoss: count(rows, r => r.beforeLimit && !r.available),
    calls: calls.length, failures: count(calls, r => r.reason && r.reason !== 'none'),
    invalid: count(calls, r => r.reason === 'invalid'), modelAbstentions: count(calls, r => r.reason === 'none'),
    latencyMs: latency(calls.map(r => r.ms)), baselineMs: latency(rows.map(r => r.baseMs)),
    fixed: count(rows, r => !correct(r, 'baseline') && correct(r, 'llm')),
    harmed: count(rows, r => correct(r, 'baseline') && !correct(r, 'llm')),
    gainedAbstentions: count(rows, r => !r.expected.length && r.baseline !== null && r.llm === null),
    lostAbstentions: count(rows, r => !r.expected.length && r.baseline === null && r.llm !== null)
  }
  for (const arm of ['baseline', 'first', 'llm', 'agree']) {
    const tp = count(rows, r => r.expected.includes(r[arm]))
    const fp = count(rows, r => r[arm] !== null) - tp
    const fn = positives - tp
    total[arm] = {
      tp, fp, fn, precision: rate(tp, tp + fp), recall: rate(tp, positives), f1: rate(2 * tp, 2 * tp + fp + fn),
      correctAbstentions: count(rows, r => !r.expected.length && r[arm] === null),
      unanswered: count(rows, r => r.expected.length && r[arm] === null),
      resolvedPairs: count(pairs, pair => pair.every(r => correct(r, arm)))
    }
  }
  return total
}
