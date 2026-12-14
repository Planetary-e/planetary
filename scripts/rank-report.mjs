import { summarize } from './before-report.mjs'

const count = (rows, condition) => rows.filter(condition).length

export function report(rows, names) {
  const { requests, openings, pairs, empty, positives, ...arms } = summarize(rows, names)
  const total = { requests, openings, pairs, empty, positives }
  for (const name of names) {
    const control = name === 'ranked' ? 'baseline' : name.replace(/Ranked$/, '')
    const { asked, retrieved, tp, fp, fn, precision, recall, f1, abstainedCorrectly, unanswered, resolved } = arms[name]
    const correct = (r, arm) => r.expected.includes(r[arm].id)
    const reciprocal = rows.reduce((sum, r) => sum + (r[name].rank ? 1 / r[name].rank : 0), 0)
    total[name] = { asked, retrieved, tp, fp, fn, precision, recall, f1, abstainedCorrectly, unanswered, resolved,
      wrongOnMatchable: requests - empty - tp - unanswered,
      retrievedButUnanswered: count(rows, r => r[name].retrieved && r[name].id === null),
      surviving: count(rows, r => r[name].rank > 0), cosineFirst: count(rows, r => r[name].cosineFirst),
      top1: count(rows, r => r[name].rank === 1), mrr: requests > empty ? reciprocal / (requests - empty) : null,
      gained: count(rows, r => correct(r, name) && !correct(r, control)),
      lost: count(rows, r => !correct(r, name) && correct(r, control)),
      newFalseAlarms: count(rows, r => !r.expected.length && r[control].id === null && r[name].id !== null) }
  }
  return total
}

export function improves(a, b) {
  return a.precision !== null && b.precision !== null && b.tp > a.tp && b.f1 > a.f1 &&
    b.unanswered < a.unanswered && b.precision >= a.precision && b.abstainedCorrectly >= a.abstainedCorrectly
}
